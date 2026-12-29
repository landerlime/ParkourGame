# Run Your Way 回放上传服务

这是一个供宿主接入的 Node.js 24 模块。单文件版、网页版、`pnpm dev` 均不会启动它或自动上传。可在项目根目录用 `node --test test/server-*.test.mjs` 在本机验证。测试使用临时数据，HTTP 只监听回环地址。

## 可信服务如何接入

```js
import {createReplayStore} from './server/replay-store.mjs';
import {createReplayServer} from './server/upload-server.mjs';

export function startUploads(databasePath, verifySession) {
  const store = createReplayStore(databasePath);
  const server = createReplayServer({store, authenticate: verifySession});
  server.listen(4190, '127.0.0.1');
  server.once('close', () => store.close());
  return {server, store};
}
```

- 传入站点已有的 `verifySession(bearerToken, abortSignal)`。它要核验会话是否有效、过期或已被撤销。成功返回稳定的内部玩家 ID，失败返回 `null`。支持异步，查询应响应取消信号。ID 限 1 到 64 个英文字母、数字、下划线或短横线。客户端不能指定玩家 ID。
- **只有可信计分服务**在独立确认通关和计时后才能调用 `store.recordVerified(playerId, {mapId, course, scoreTicks})`。不要把它直接暴露给客户端，也不要把浏览器事件当成成绩证明。项目目前还没有线上登录、权威计分或反作弊服务。回放检查只能确认结构与获批成绩一致。
- 每个地图版本按用时保留三名不同玩家，平局先到者优先。刷新个人最佳时旧回放立即解绑，新记录在上传成功前显示为 `hasReplay: false`，可以重新申请上传。启动时清理已移除地图和过期版本。使用独立 SQLite 文件，存放在静态目录之外。不要让不同版本的服务同时操作该文件。
- `store.top(mapId)` 返回排行榜摘要。观众点回看时宿主可用对应行调用 `store.read(row.playerId, row)` 取得二进制数据，过期或未上传返回 `null`。当前模块仅提供上传 HTTP 接口，未开放公共查询或下载接口。

## 浏览器接入

在计分服务已确认名次后，宿主可传入 `runyourways:best` 的事件详情和短期登录令牌。以下示例使用同源 HTTPS，令牌和上传凭证都只通过请求头传送。

```js
async function uploadBest(detail, token) {
  const Authorization = 'Bearer ' + token;
  const res = await fetch('/api/replays/ticket', {
    method: 'POST', redirect: 'error',
    headers: {Authorization, 'Content-Type': 'application/json'},
    body: JSON.stringify(detail)
  });
  if (res.status === 204) return; // 无需上传
  if (res.status !== 200) throw Error('申请失败 ' + res.status);
  const {ticket, maxBytes} = await res.json();
  const best = window.RunYourWaysReplay.exportBest(detail);
  if (!best || best.bytes.length > maxBytes) return;
  const saved = await fetch('/api/replays/upload', {
    method: 'PUT', redirect: 'error',
    headers: {Authorization, 'X-Replay-Ticket': ticket,
              'Content-Type': 'application/octet-stream'},
    body: best.bytes
  });
  if (saved.status !== 204) throw Error('上传失败 ' + saved.status);
}
```

申请只接受 `mapId`、`course` 和 `scoreTicks` 三个字段。凭证绑定账号、地图版本和成绩，60 秒有效，每个账号只有最近一张可用。服务在读取文件前消耗凭证，断线或文件损坏后需要重新申请。服务器在收件前和事务写入时分别核对名次。已保存的记录不能重复写入。

## 单进程默认限制

| 范围 | 限制 |
| --- | --- |
| 每 60 秒固定窗口 | 每个连接来源 IP 60 次，每个账号 12 次，全服务 600 次 |
| 获准上传尝试 | 每账号每窗口 3 次，全服务 48 次，失败也计数 |
| 并发 | 64 个连接，最多 8 个回放上传，每账号同时最多 1 个 |
| 请求 | 请求头 4 KiB，成绩摘要 512 字节，二进制回放 2 MiB |
| 超时 | 请求头 5 秒，请求 15 秒 |
| 文件 | 仅 SRP v1，按获批时长限制帧数与解压量，校验版本、校验和、计时、关卡进度和终点 |

超限返回 `429` 并附 `Retry-After`。并发满时返回 `503`。凭证无效返回 `403`，名次变化或已有上传返回 `409`，文件内容错误返回 `422`。不要循环重试。接口要求明确的 Content-Length，不接受 HTTP 内容压缩或分块上传。支持 Expect: 100-continue。

上线时在 HTTPS 网关再限制来源、连接、带宽和请求体大小，避免流量先占满入口。服务按套接字对端限流，忽略客户端转发头。经反向代理时，同一代理的请求共享该 IP 配额，在网关按真实来源限流并按流量调整后端配额。单个进程维护限流计数和短期凭证，重启后凭证失效。水平扩容前应共享限流计数和凭证，并保证原子消费。不要记录 Authorization、X-Replay-Ticket 或原始回放内容。

可参考 OWASP 的[资源消耗限制](https://owasp.org/API-Security/editions/2023/en/0xa4-unrestricted-resource-consumption/)和[上传文件校验建议](https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html)。
