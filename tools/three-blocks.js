// Solo lo que usa blocks.js de three@0.180.0. Para regenerarlo, desde esta carpeta:
//   npm i --no-save esbuild three@0.180.0
//   npx esbuild three-blocks.js --bundle --minify --format=esm --legal-comments=inline --outfile=../vendor/three/three-blocks.min.js
export { WebGLRenderer, Scene, PerspectiveCamera, PMREMGenerator, DirectionalLight, HemisphereLight, InstancedMesh, MeshStandardMaterial, MeshBasicMaterial, BoxGeometry, InstancedBufferAttribute, Color, Euler, Quaternion, Vector3, Matrix4, NeutralToneMapping, PCFSoftShadowMap } from 'three';
export { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
export { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
