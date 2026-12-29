// Editor-only bridge. Runtime movement, physics and rendering remain in Three.js.
using System;
using System.IO;
using System.Collections.Generic;
using System.Linq;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.ProBuilder;
using UnityEngine.SceneManagement;
using UnityEngine.Rendering;

namespace RunYourWays.Editor
{
    [InitializeOnLoad]
    public static class PoolCircuit
    {
        const string Root = "Assets/ParkourRace";
        public const string ScenePath = Root + "/PoolCircuit.unity";
        const string Source = Root + "/Editor/race.source.json";
        const string IndexPath = Root + "/Editor/links.json";
        const string Output = "Exports/ParkourRace/race.edited.json";
        const string Menu = "Tools/环池/";
        static bool building;
        [Serializable] class Group { public string color; public int[] ids; }
        [Serializable] class Strip { public Vector3 center,size; }
        [Serializable] class Item
        {
            public string key,name,shade,parent;
            public int quarter,number;
            public Vector3 position;
            public Vector3[] vertices;
            public Group[] polygons,submeshes;
            public Strip[] strips;
        }
        [Serializable] class Layout { public string stamp; public Item[] blocks,props; }
        [Serializable] class Link { public string key,gid; }
        [Serializable] class Links { public string stamp; public Link[] items; }
        [Serializable] class Row
        {
            public string key,name;
            public Vector3[] points;
            public int[] triangles;
            public Vector3 origin,right,up,forward;
        }
        [Serializable] class Snapshot { public string stamp; public Row[] items; }
        static readonly Dictionary<string,Material> palette = new Dictionary<string,Material>();
        static readonly Dictionary<string,Transform> folders = new Dictionary<string,Transform>();
        static readonly Dictionary<string,GameObject> objects = new Dictionary<string,GameObject>();

        static PoolCircuit()
        {
            EditorSceneManager.sceneSaved += scene => {
                if(scene.path==ScenePath && !building) {
                    try { Debug.Log(Write(scene)); }
                    catch(Exception e) { Debug.LogError("环池导出失败 · "+e.Message); }
                }
            };
        }
        static void SaveText(string path,string text)
        {
            Directory.CreateDirectory(Path.GetDirectoryName(path));
            File.WriteAllText(path+".tmp",text);
            FileUtil.ReplaceFile(path+".tmp",path);
            if(File.Exists(path+".tmp")) File.Delete(path+".tmp");
        }
        static Material Mat(string name)
        {
            if(palette.TryGetValue(name,out var mat)) return mat;
            string path=Root+"/Surfaces/"+name+".mat";
            mat=AssetDatabase.LoadAssetAtPath<Material>(path);
            if(!mat)
            {
                var tint=name=="Tile"?"e5e4d8":name=="Lagoon"?"88b4b0":name=="Baffle"?"bec3b9":
                    name=="Slope"?"c6d6ce":name;
                if(!ColorUtility.TryParseHtmlString("#"+tint,out Color color))throw new Exception(name);
                mat=new Material(Shader.Find("Universal Render Pipeline/Lit")) {name=name,color=color};
                mat.SetFloat("_Smoothness",name=="479ca7"?.87f:.17f);
                if(name.Length!=6)
                {
                    var tex=palette.ContainsKey("Tile") ? (Texture2D)palette["Tile"].GetTexture("_BaseMap") : AssetDatabase.LoadAssetAtPath<Texture2D>(Root+"/Surfaces/Grout.asset");
                    if(!tex)
                    {
                        tex=new Texture2D(128,128,TextureFormat.RGBA32,true);
                        tex.name="Grout";tex.anisoLevel=4;
                        for(int j=0;j<128;j++)for(int i=0;i<128;i++)
                        {
                            float v=(i%32==0||j%32==0)?.79f:.994f;
                            tex.SetPixel(i,j,new Color(v,v,v));
                        }
                        tex.Apply(); AssetDatabase.CreateAsset(tex,Root+"/Surfaces/Grout.asset");
                    }
                    mat.SetTexture("_BaseMap",tex);
                }
                AssetDatabase.CreateAsset(mat,path);
            }
            palette[name]=mat;
            return mat;
        }
        static Transform Folder(string path)
        {
            if(folders.TryGetValue(path,out var t))return t;
            int slash=path.LastIndexOf('/');
            t=new GameObject(path.Substring(slash+1)).transform;
            if(slash>=0)t.SetParent(Folder(path.Substring(0,slash)),false);
            folders[path]=t;return t;
        }
        static string Zone(Item b)
        {
            float x=b.position.x,z=b.position.z;
            if(b.name=="basin")return "00 池底";
            if(x>-18&&z<18)return "01 出发台";
            if(x>-12&&z<163)return "02 东侧水道";
            if(z>=163)return "03 北岸";
            if(x<-144&&z>9)return "04 西池";
            if(z<14)return "05 回水弯";
            return "06 内场";
        }
        static void Block(Item b)
        {
            var verts=new List<Vector3>();
            var faces=new List<Face>();
            foreach(var poly in b.polygons)
            {
                int k=verts.Count;
                foreach(int id in poly.ids)verts.Add(b.vertices[id]);
                faces.Add(new Face(poly.ids.Length==3 ? new[]{k,k+1,k+2} : new[]{k,k+1,k+2,k,k+2,k+3}));
            }
            var pb=ProBuilderMesh.Create(verts,faces);
            pb.name=b.key+"  "+b.name;
            pb.transform.position=b.position;
            pb.transform.SetParent(string.IsNullOrEmpty(b.parent)?Folder("01 赛道 · ProBuilder/"+Zone(b)):objects[b.parent].transform,true);
            pb.GetComponent<MeshRenderer>().sharedMaterial=Mat(b.shade);
            var collider=pb.GetComponent<MeshCollider>();
            if(!collider)collider=pb.gameObject.AddComponent<MeshCollider>();
            collider.sharedMesh=pb.GetComponent<MeshFilter>().sharedMesh;
            objects.Add(b.key,pb.gameObject);
        }
        static void Prop(Item p)
        {
            var group=p.name=="vault"?"02 拱门":p.name=="springboard"?"03 机关/跳板":
                p.name=="jet"?"03 机关/加速带":p.name=="marble"?"03 机关/瓷球":
                p.name=="water"||p.name=="touchline"?"05 水面与起点 · 固定":"04 池边设施/"+p.name;
            var go=new GameObject(p.key+"  "+(p.number>0?"计时拱 0"+p.number:p.name));
            var t=go.transform;
            t.SetParent(Folder(group),false);t.position=p.position;t.rotation=Quaternion.Euler(0,90*p.quarter,0);
            var mesh=new Mesh {name=p.key,vertices=p.vertices,subMeshCount=p.submeshes.Length};
            for(int k=0;k<p.submeshes.Length;k++)mesh.SetTriangles(p.submeshes[k].ids,k);
            mesh.RecalculateNormals();mesh.RecalculateBounds();
            AssetDatabase.CreateAsset(mesh,Root+"/Fixtures/"+p.key+".asset");
            go.AddComponent<MeshFilter>().sharedMesh=mesh;
            go.AddComponent<MeshRenderer>().sharedMaterials=p.submeshes.Select(s=>Mat(s.color)).ToArray();
            if(p.strips!=null)foreach(var s in p.strips)
            {
                var box=go.AddComponent<BoxCollider>();
                box.center=t.InverseTransformPoint(s.center);
                box.size=p.quarter%2==1 ? new Vector3(s.size.z,s.size.y,s.size.x) : s.size;
            }
            objects.Add(p.key,go);
        }
        static void Lighting()
        {
            var light=new GameObject("日光").AddComponent<Light>();
            light.type=LightType.Directional;light.color=new Color(1,.967f,.901f);
            light.intensity=1.4f;light.shadows=LightShadows.Soft;
            light.transform.rotation=Quaternion.Euler(52,-32,0);
            RenderSettings.ambientMode=AmbientMode.Trilight;
            RenderSettings.ambientSkyColor=new Color(.79f,.85f,.88f);
            RenderSettings.ambientEquatorColor=new Color(.67f,.71f,.72f);
            RenderSettings.ambientGroundColor=new Color(.43f,.54f,.55f);
            var cam=new GameObject("环池总览").AddComponent<Camera>();
            cam.transform.position=new Vector3(-4,179,-101);
            cam.transform.LookAt(new Vector3(-77,10,80));cam.fieldOfView=57;
            cam.nearClipPlane=.15f;cam.farClipPlane=1100;
            cam.clearFlags=CameraClearFlags.SolidColor;cam.backgroundColor=new Color(.78f,.84f,.86f);
        }
        static void Focus(Vector3 p,Vector3 angles,float size)
        {
            var sv=SceneView.lastActiveSceneView;
            if(!sv)return;
            Selection.activeObject=null;
            sv.orthographic=false;sv.LookAtDirect(p,Quaternion.Euler(angles),size);
            sv.Repaint();
        }
        [MenuItem(Menu+"定位出发台")]
        public static void StartView(){Focus(new Vector3(0,2,18),new Vector3(38,-23,0),25);}
        [MenuItem(Menu+"全图总览")]
        public static void Overview(){Focus(new Vector3(-77,11,82),new Vector3(59,-18,0),135);}
        [MenuItem(Menu+"定位内场")]
        public static void Court(){Focus(new Vector3(-79,25,80),new Vector3(44,28,0),68);}
        [MenuItem(Menu+"从原图创建独立场景")]
        public static void Build()
        {
            if(EditorApplication.isPlayingOrWillChangePlaymode||File.Exists(ScenePath)||File.Exists(IndexPath))
                throw new Exception("场景已存在或处于播放模式。保留已有内容，未重新生成。");
            var input=JsonUtility.FromJson<Layout>(File.ReadAllText(Source));
            if(input.blocks.Length==0 || input.props.Length==0) throw new Exception("缺少原图");
            var old=SceneManager.GetActiveScene();
            bool clean=SceneManager.sceneCount==1&&!old.isDirty&&old.path=="Assets/Scenes/MapEditor.unity";
            objects.Clear();folders.Clear();palette.Clear();
            building=true;
            try
            {
                foreach(string dir in new[]{"Surfaces","Fixtures"})
                    if(!AssetDatabase.IsValidFolder(Root+"/"+dir))AssetDatabase.CreateFolder(Root,dir);
                var scene=EditorSceneManager.NewScene(NewSceneSetup.EmptyScene,NewSceneMode.Additive);
                SceneManager.SetActiveScene(scene);
                Lighting();
                AssetDatabase.StartAssetEditing();
                try
                {
                    Mat("Tile");Mat("Lagoon");Mat("Slope");Mat("Baffle");
                    foreach(var p in input.props)Prop(p);
                    foreach(var b in input.blocks)Block(b);
                }
                finally{AssetDatabase.StopAssetEditing();}
                if(!EditorSceneManager.SaveScene(scene,ScenePath))throw new Exception("无法保存场景");
                var ids=new GlobalObjectId[objects.Count];
                var pairs=objects.ToArray();
                GlobalObjectId.GetGlobalObjectIdsSlow(pairs.Select(x=>(UnityEngine.Object)x.Value).ToArray(),ids);
                var links=pairs.Select((x,i)=>new Link {key=x.Key,gid=ids[i].ToString()}).ToArray();
                if(links.Select(x=>x.gid).Distinct().Count()!=links.Length)throw new Exception("对象标识重复");
                SaveText(IndexPath,JsonUtility.ToJson(new Links{stamp=input.stamp,items=links},true));
                AssetDatabase.ImportAsset(IndexPath);
                if(clean&&!old.isDirty)EditorSceneManager.CloseScene(old,true);
                Overview();
                Debug.Log(Write(scene));
            }
            finally {building=false;objects.Clear();folders.Clear();palette.Clear();}
        }
        [MenuItem(Menu+"导出到 Three.js 交换文件")]
        public static void Export()
        {
            var scene=SceneManager.GetSceneByPath(ScenePath);
            if(!scene.IsValid()||!scene.isLoaded)throw new Exception("请先打开环池场景");
            Debug.Log(Write(scene));
        }
        public static string Write(Scene scene)
        {
            if(scene.path!=ScenePath)throw new Exception("错误的场景");
            var links=JsonUtility.FromJson<Links>(File.ReadAllText(IndexPath));
            var keys=links.items.ToDictionary(x=>x.gid,x=>x.key);
            var nodes=scene.GetRootGameObjects().SelectMany(x=>x.GetComponentsInChildren<Transform>(true))
                .Where(t=>t.GetComponent<MeshFilter>()||t.GetComponent<ProBuilderMesh>()).ToArray();
            var ids=new GlobalObjectId[nodes.Length];
            GlobalObjectId.GetGlobalObjectIdsSlow(nodes.Select(t=>(UnityEngine.Object)t.gameObject).ToArray(),ids);
            var rows=new List<Row>();
            for(int i=0;i<nodes.Length;i++)
            {
                var t=nodes[i];
                if(!t.gameObject.activeInHierarchy)continue;
                keys.TryGetValue(ids[i].ToString(),out string key);
                var pb=t.GetComponent<ProBuilderMesh>();
                var mesh=t.GetComponent<MeshFilter>()?.sharedMesh;
                var row=new Row{key=key,name=t.name,origin=t.position,right=t.TransformVector(Vector3.right),
                    up=t.TransformVector(Vector3.up),forward=t.TransformVector(Vector3.forward)};
                if(key!=null&&key.StartsWith("P"))
                {
                    if(pb||!mesh||mesh.name!=key)throw new Exception(t.name+" · 请保留设施原始网格");
                }
                else if(pb)
                {
                    row.points=pb.positions.Select(v=>t.TransformPoint(v)).ToArray();
                    row.triangles=pb.faces.SelectMany(f=>f.indexes).ToArray();
                }
                else if(mesh && mesh.name=="Cube")
                {
                    row.points=mesh.vertices.Select(v=>t.TransformPoint(v)).ToArray();
                    row.triangles=mesh.triangles;
                }
                else throw new Exception(t.name+" · 请使用 ProBuilder 实体或 Cube，设施仅支持移动原件");
                rows.Add(row);
            }
            SaveText(Output,JsonUtility.ToJson(new Snapshot{stamp=links.stamp,items=rows.ToArray()}));
            return "环池已导出 "+rows.Count+" 项 · "+Path.GetFullPath(Output);
        }
    }
}
