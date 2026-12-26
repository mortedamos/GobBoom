// Explosions in front of the page: the game's own effects, drawn a second time by themselves
// onto a see-through canvas that lies over whatever is there.
import * as THREE from 'three';
import { Effects } from './fx.js';

export class Front {
  constructor(stage, canvas) {
    Object.assign(this, { stage, canvas });
    this.pen = canvas.getContext('2d');
    this.scene = new THREE.Scene();
    this.scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a70, 3));
    // Everything as on the real stage, except that there is no ground to scorch or mow.
    this.fx = new Effects(Object.assign(Object.create(stage), { scene: this.scene, mow() {} }));
    this.fx.mark = () => {};
    // Not in the middle of the first bang.
    stage.renderer.compile(this.scene, stage.camera);
  }

  // Call just before the stage itself is drawn, since this borrows its canvas.
  draw(dt) {
    const { stage, canvas, pen } = this;
    const from = stage.renderer.domElement;
    this.fx.calm = stage.calm;
    this.fx.update(dt);
    if (canvas.width !== from.width || canvas.height !== from.height) Object.assign(canvas, { width: from.width, height: from.height });
    stage.renderer.setClearColor(0, 0);
    stage.renderer.render(this.scene, stage.camera);
    pen.clearRect(0, 0, canvas.width, canvas.height);
    pen.drawImage(from, 0, 0);
  }

  dispose() {
    this.scene.traverse((o) => o.geometry?.dispose());
    this.canvas.width = this.canvas.height = 0;
  }
}
