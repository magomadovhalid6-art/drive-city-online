// Собирает один файл для запуска двойным щелчком. Машины, здания и текстуры включены.
const fs = require("node:fs");
const path = require("node:path");
const esbuild = require("esbuild");

const read = file=>fs.readFileSync(file,"utf8");
const data = (file,mime)=>"data:"+mime+";base64,"+fs.readFileSync(file).toString("base64");
const script=esbuild.buildSync({
  entryPoints:["game.js"], bundle:true, minify:true, target:"es2020", format:"iife",
  alias:{three:path.resolve("vendor/three.js")}, write:false, legalComments:"inline"
}).outputFiles[0].text;
const licenses=["city/maps/LICENSE.md","vendor/THREE-LICENSE.txt","vendor/fonts/barlow-condensed-LICENSE.txt",
  "vendor/fonts/manrope-LICENSE.txt","vendor/draco/LICENSE.txt"].map(read).join("\n");
let html=read("index.html")
  .replace('<link rel="stylesheet" href="./style.css?v=1.5">',()=>"<style>"+read("style.css")+"</style>")
  .replace(/<script type="importmap">[\s\S]*?<\/script>/,"")
  .replace(/\.\/(?:vendor\/fonts|city)\/[\w.-]+\.(webp|woff2)/g,(file,ext)=>data(file,ext==="webp"?"image/webp":"font/woff2"))
  .replace(/<script type="module" src="\.\/game\.js\?v=1\.5"[^>]*><\/script>/,()=>{
    const car=JSON.stringify(data('priora-city.glb','model/gltf-binary'));
    const assets=Object.fromEntries(fs.readdirSync('city/assets').map(f=>
      [f,data('city/assets/'+f,f.endsWith('.glb')?'model/gltf-binary':'image/jpeg')]));
    return "<script>window.driveAssets="+JSON.stringify(assets)+";window.embeddedPriora="+car+";\n"+script.replace(/<\/script/gi,"<\\/script")+
      "</script>\n<!-- "+licenses.replaceAll("--","- -")+" -->";
  });
fs.writeFileSync("Drive-City-1.5.html",html);
