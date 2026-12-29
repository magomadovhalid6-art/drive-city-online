import * as T from '../vendor/three.js';

// Берём снимок настоящего кузова с установленным тюнингом один раз перед поездкой.
export function instrumentPhoto(renderer,car,canvas){
  const stage=new T.Scene(),camera=new T.PerspectiveCamera(29,2.25,.1,40);
  const parent=car.parent,viewport=renderer.getViewport(new T.Vector4());
  const previous=car.position.clone(),ratio=renderer.getPixelRatio();
  const sun=new T.DirectionalLight(0xffffff,3.3);sun.position.set(3,6,4);
  stage.background=new T.Color(0x0b1822);stage.environment=parent.environment;
  stage.add(new T.HemisphereLight(0xf2f8ff,0x657993,2.2),sun,car);
  car.position.set(0,0,0);
  camera.position.set(4.56,1.74,2.466);camera.lookAt(0,.78,0);
  const out=renderer.domElement,w=canvas.width,h=canvas.height;
  try{
    renderer.setViewport(0,0,w/ratio,h/ratio);renderer.render(stage,camera);
    canvas.getContext('2d').drawImage(out,0,out.height-h,w,h,0,0,w,h);
  }finally{
    renderer.setViewport(viewport);car.position.copy(previous);parent.add(car);
  }
}
