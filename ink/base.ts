namespace Ink {
  const tuning = {
    speed: 240, acceleration: 2000, braking: 3200,
    jumpHeight: 100, airTime: 0.7, stepHeight: 12,
    spacing: 54, hover: 26, followRate: 11, margin: 14
  };
  const gravity = 8 * tuning.jumpHeight / tuning.airTime ** 2;
  const limit = (n:number, lo:number, hi:number) => Math.max(lo, Math.min(hi, n));

  export class Base {
    readonly player:Player = {x:0,y:0,vx:0,vy:0,grounded:true,inWater:false};
    readonly buddy:Point = {x:0,y:0};
    private facing = 1;
    private hoverY = 0;

    constructor(private readonly world:World) { this.reset(); }

    reset():void {
      const x = this.world.width / 6;
      this.facing = 1;
      Object.assign(this.player, {x, y:this.world.floorY, vx:0, vy:0, grounded:true, inWater:false});
      this.buddy.x = x - tuning.spacing;
      this.hoverY = this.buddy.y = this.world.floorY - tuning.hover;
    }

    step(frame:Frame, motion:Motion|undefined, roads:readonly Road[]):void {
      const {dt,input} = frame;
      const p = this.player;
      const {width, halfWidth, playerHeight} = this.world;
      const controlled = motion?.mode === 'fly' || motion?.mode === 'dive';
      const direction = Number(input.right) - Number(input.left);
      const jump = p.grounded && (input.jump || motion?.mode === 'highJump');
      const walk = p.grounded && !jump && !controlled;
      let dy:number;
      if (controlled) {
        p.vx = motion.vx ?? 0;
        p.vy = motion.vy ?? 0;
        dy = p.vy * dt;
      } else {
        const target = direction * tuning.speed * (motion?.speedFactor ?? 1);
        const change = (direction ? tuning.acceleration : tuning.braking) * dt;
        p.vx += limit(target - p.vx, -change, change);
        if (jump) {
          const height = tuning.jumpHeight * (motion?.jumpFactor ?? 1);
          p.vy = -Math.sqrt(2 * gravity * height);
        }
        dy = (p.vy + gravity * dt / 2) * dt;
        p.vy += gravity * dt;
      }
      const facing = controlled ? Math.sign(p.vx) : direction;
      if (facing) this.facing = facing;
      const endX = limit(p.x + p.vx * dt, halfWidth, width - halfWidth);
      if ((endX === halfWidth && p.vx < 0) || (endX === width - halfWidth && p.vx > 0)) p.vx = 0;

      // 横向每像素检查一次脚底中心，避免快跑时跨过台阶接缝。
      const startX = p.x;
      const steps = Math.max(1, Math.ceil(Math.abs(endX - startX)));
      for (let i = 1; i <= steps; i++) {
        p.x = startX + (endX - startX) * i / steps;
        const nextY = p.y + dy / steps;
        const surface = this.surface(roads, nextY, walk && p.grounded && endX !== startX);
        p.grounded = dy >= 0 && surface !== Infinity;
        if (p.grounded) {
          p.y = surface;
          p.vy = 0;
        } else {
          p.y = Math.max(playerHeight, nextY);
          if (nextY <= playerHeight) p.vy = 0;
        }
      }
      this.follow(dt);
    }

    // 只在行走时允许上下小台阶。空中从下往上穿过，下降时落到最高的可达表面。
    private surface(roads:readonly Road[], nextY:number, walking:boolean):number {
      const {x,y} = this.player;
      const reach = walking ? tuning.stepHeight : 0;
      const low = y - reach - 1e-7;
      const high = Math.max(nextY, y + reach) + 1e-7;
      let best = this.world.floorY <= high ? this.world.floorY : Infinity;
      for (const {points} of roads) {
        for (let i = 1; i < points.length; i++) {
          const a = points[i-1], b = points[i];
          if (a.x === b.x || x < Math.min(a.x,b.x) || x > Math.max(a.x,b.x)) continue;
          const h = a.y + (b.y - a.y) * (x - a.x) / (b.x - a.x);
          if (h >= this.world.playerHeight && h >= low && h <= high && h < best) best = h;
        }
      }
      return best;
    }

    private follow(dt:number):void {
      const {player:p,buddy:b,world:w} = this;
      const {margin,spacing,hover,followRate} = tuning;
      let target = p.x - this.facing * spacing;
      if (target < margin || target > w.width - margin) target = p.x + this.facing * spacing;
      const blend = 1 - Math.exp(-followRate * dt);
      b.x += (target - b.x) * blend;
      // 换边时沿弧线抬高，越过头顶。
      const arc = Math.max(0, 1 - ((b.x - p.x) / spacing) ** 2);
      this.hoverY += (p.y - hover - this.hoverY) * blend;
      const lift = arc * (w.playerHeight + margin - hover + 10);
      b.y = limit(this.hoverY - lift, margin, w.height - margin);
    }
  }
}
