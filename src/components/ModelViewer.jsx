import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { STLLoader } from 'three/examples/jsm/loaders/STLLoader.js';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { ThreeMFLoader } from 'three/examples/jsm/loaders/3MFLoader.js';

const plastic = () => new THREE.MeshStandardMaterial({ color: 0xf08c4a, metalness: 0.1, roughness: 0.6 });

async function loadModel(url, type) {
  if (type === 'stl') {
    const geometry = await new STLLoader().loadAsync(url);
    geometry.computeVertexNormals();
    return new THREE.Mesh(geometry, plastic());
  }
  if (type === 'obj') {
    const object = await new OBJLoader().loadAsync(url);
    object.traverse((child) => {
      if (child.isMesh) child.material = plastic();
    });
    return object;
  }
  if (type === '3mf') return new ThreeMFLoader().loadAsync(url);
  return (await new GLTFLoader().loadAsync(url)).scene;
}

export default function ModelViewer({ url, type }) {
  const host = useRef(null);
  const [state, setState] = useState('loading');

  useEffect(() => {
    const element = host.current;
    let disposed = false;
    let frame = 0;
    setState('loading');

    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch {
      setState('error');
      return undefined;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    element.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 1000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x445066, 2.2));
    const sun = new THREE.DirectionalLight(0xffffff, 1.4);
    sun.position.set(1, 2, 1.5);
    camera.add(sun);
    scene.add(camera);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true;
    controls.autoRotate = true;
    controls.addEventListener('start', () => (controls.autoRotate = false));

    const resize = () => {
      const { clientWidth: width, clientHeight: height } = element;
      renderer.setSize(width, height);
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(element);
    resize();

    loadModel(url, type)
      .then((object) => {
        if (disposed) return;
        if (type === 'stl' || type === '3mf') object.rotation.x = -Math.PI / 2; // CAD files are Z-up
        const box = new THREE.Box3().setFromObject(object);
        object.position.sub(box.getCenter(new THREE.Vector3()));
        const radius = box.getSize(new THREE.Vector3()).length() / 2 || 1;
        const distance = (radius / Math.sin(THREE.MathUtils.degToRad(camera.fov / 2))) * 1.1;
        camera.position.set(1, 0.8, 1).setLength(distance);
        camera.near = distance / 100;
        camera.far = distance * 10;
        camera.updateProjectionMatrix();
        scene.add(object);
        setState('ready');
      })
      .catch(() => !disposed && setState('error'));

    const tick = () => {
      controls.update();
      renderer.render(scene, camera);
      frame = requestAnimationFrame(tick);
    };
    tick();

    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      observer.disconnect();
      controls.dispose();
      scene.traverse((child) => {
        child.geometry?.dispose();
        child.material?.dispose?.();
      });
      renderer.dispose();
      renderer.forceContextLoss();
      renderer.domElement.remove();
    };
  }, [url, type]);

  return (
    <div className="viewer" ref={host}>
      {state === 'loading' && <span className="viewer-msg">טוען מודל…</span>}
      {state === 'error' && <span className="viewer-msg">לא הצלחתי להציג את המודל. אפשר להוריד את הקובץ.</span>}
    </div>
  );
}
