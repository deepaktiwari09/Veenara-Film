#pragma once

namespace night::cast {
struct Chain { Point root,joint,end; };
// Equal-length two-bone IK, with a selectable bend side and reach limit.
inline Chain bend(Point root,Point goal,F bone,F side) {
  Point d=goal-root;
  F dist=hypotf(d.x,d.y);
  Point n=dist<.001f ? Point{0,1} : d*(1/dist);
  F half=min(dist*.5f,bone);
  Point mid=root+n*half;
  return {root,mid+Point{-n.y,n.x}*(side*sqrtf(max(0.f,bone*bone-half*half))),root+n*(2*half)};
}
struct Pose {
  Point hip,chest,head;
  Chain legs[2],arms[2];
  F yaw,front,tilt,phase,look,blink,size,roll;
  int hand;
  Point cloth[7];
  Point drape[5][5];
};
// Reconstruct a short local history instead of carrying mutable state across seeks.
inline F cycle(const Character& c,const Cue& q) {
  F speed=q.action==Action::Run ? 1.85f : q.action==Action::Sneak ? .56f : 1.f;
  return (q.frame-q.start)*temperament(c).pace*speed/30;
}
inline F strideLength(const Character& c) { return build(c).leg*.78f*c.stride; }
inline F travel(const Character& c,const Cue& q) {return 2*cycle(c,q)*strideLength(c);}
inline Pose pose(const Character& c,const Cue& q) {
  Pose p{};
  Build b=build(c);
  auto t=temperament(c);
  using A=Action;
  A a=q.action;
  int dt=q.frame-q.start;
  F u=progress(q),ease=face::ease(u),beat=sin(3.141593f*u);
  F angle=(int(q.view)+q.turn*face::ease((dt-4)/12.f))*.78539816f;
  p.yaw=sin(angle); p.front=cos(angle);
  F dir=p.yaw<-.01f ? -1.f : 1.f;
  p.hand=dir>0 ? 1 : 0;
  F spread=.28f+.72f*abs(p.front), clock=(q.frame+q.offset)*t.pace/30;
  p.phase=cycle(c,q)*6.2831853f;
  p.blink=face::blinking(q.frame+q.offset);
  p.look=q.gaze+t.glance*sin(clock*4)+clamp(q.turn,-1.f,1.f)*3*
    face::ease(dt/3.f)*(1-face::ease((dt-4)/12.f));
  p.size=b.size;
  bool walking=a==A::Walk||a==A::Run||a==A::Sneak;
  F step=walking ? sin(p.phase) : 0;
  F lift=a==A::Jump ? 47*beat : 0;
  F settle=a==A::Sit ? ease : a==A::Stand ? 1-ease : 0;
  F crouch=b.leg*(settle*.45f+(a==A::Sneak?.23f:a==A::PickUp?.55f*beat:a==A::Crawl?.64f:0));
  F recoil=a==A::DoubleTake ? sin(12.56637f*u)*beat : a==A::JawDrop ? beat : 0;
  p.roll=dir*(a==A::Faint ? 89*ease : a==A::Fall ? 82*ease : a==A::Slip ? -49*beat : 0);
  p.hip={a==A::Shake?3*sin(clock*30):0,-5-b.leg*(walking?.9f:1.034f)+crouch-lift+
    (walking?2.5f*t.bob*abs(step):0)};
  F lean=(b.lean+t.lean+(a==A::Run?8:0)+(a==A::PickUp?17*beat:0)-9*recoil)*dir;
  p.chest=p.hip+Point{lean,-b.spine+sin(clock*3)*t.bob};
  if (a==A::Crawl) p.chest=p.hip+Point{dir*b.spine,-10};
  p.head=p.chest+Point{.4f*lean,-37*b.size};
  p.tilt=dir*(b.lean*.6f-10*recoil+step*2+(a==A::Realize?-10*ease:0));
  if (a==A::Glance) p.look+=dir*4*beat;
  for (int i=0;i<2;i++) {
    F sign=i?1.f:-1.f;
    F ph=cycle(c,q)+i*.5f;
    ph-=floor(ph);
    // Stance is linear and opposite root travel. Swing returns the foot in air.
    F swing=max(0.f,2*ph-1);
    F dx=walking ? strideLength(c)*(ph<.5f ? .5f-2*ph : face::ease(swing)-.5f) : 0;
    Point hip=p.hip+Point{sign*b.waist*.5f*spread,0};
    Point ankle{hip.x+sign*3*spread+p.yaw*dx+dir*settle*b.leg*.42f,
                -5-lift-(walking ? sin(swing*3.141593f)*b.leg*.28f : 0)};
    if (walking) {
      // Keep the planted foot within reach even for long stride settings.
      F maximum=sqrtf(max(0.f,b.leg*b.leg*1.0816f-sq(ankle.x-hip.x)));
      hip.y=max(hip.y,ankle.y-maximum);
    }
    if (a==A::Climb) ankle.y-=10*(1+sign*sin(p.phase));
    if (a==A::Slip) ankle.x+=sign*17*beat;
    if (a==A::Crawl) ankle.x-=dir*(24+sign*9*sin(p.phase));
    p.legs[i]=bend(hip,ankle,b.leg*.52f,abs(p.yaw)>.45f?-dir:-sign);
    Point shoulder=p.chest+Point{sign*b.chest*.92f*spread,4};
    F arm=b.spine*.54f;
    Point hand=shoulder+Point{sign*9*spread+sign*step*arm*t.swing,arm*1.88f};
    if (a==A::Fold) hand=p.chest+Point{-sign*b.chest*.6f,22};
    if (a==A::Climb) hand=shoulder+Point{sign*9,-arm*(1+sign*sin(p.phase))};
    if (a==A::Crawl) hand={shoulder.x+sign*12*cos(p.phase),-4};
    if (i==p.hand) {
      if (c.prop!=Prop::None && !q.hideProp) hand=shoulder+Point{dir*arm*1.34f,arm*.65f};
      switch (a) {
        case A::Point: hand=shoulder+Point{dir*2*arm,-5}; break;
        case A::Wave: hand=shoulder+Point{dir*(arm*1.25f+10*sin(p.phase*2)),-arm}; break;
        case A::Scratch: hand=p.head+Point{dir*31,-5+3*sin(p.phase*4)}; break;
        case A::Facepalm: hand=p.head+Point{0,2}; break;
        case A::Phone: hand=p.head+Point{dir*31,5}; break;
        case A::Drink: hand=p.head+Point{dir*10,22}; break;
        case A::PickUp: hand=shoulder+Point{dir*16,arm*(1.1f+beat)}; break;
        case A::Throw: hand=shoulder+Point{dir*arm*(3*ease-1),-arm*beat}; break;
        case A::OpenDoor: hand=shoulder+Point{dir*arm*(1.85f-beat),10}; break;
        default: break;
      }
      if (q.reach) hand=q.target;
    }
    p.arms[i]=bend(shoulder,hand,arm,hand.y<shoulder.y+arm && a!=A::Fold ? sign : -sign);
  }
  return p;
}
} // namespace night::cast
