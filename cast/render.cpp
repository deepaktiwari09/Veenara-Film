// Portable adapter for animate-true-shorts' human rig. Geometry stays in
// actor units; the host performs projection and rasterization.
namespace std {
template<class T> struct initializer_list {
  const T* data; __SIZE_TYPE__ count;
  const T* begin()const{return data;}
  const T* end()const{return data+count;}
};
}
using F=float;
using U=unsigned;
constexpr U ink=0x17182d;
extern "C" {
F sine(F);
F cosine(F);
void push(); void pop(); void translate(F,F); void rotate(F); void scale(F,F);
void ellipse(F,F,F,F,U,F,int);
void segment(F,F,F,F,F,U,int);
void polygon(const void*,int,U,F);
}
F sin(F f){return sine(f);}
F cos(F f){return cosine(f);}
F abs(F f){return __builtin_fabsf(f);}
F floor(F f){return __builtin_floorf(f);}
F sqrtf(F f){return __builtin_sqrtf(f);}
F sq(F f){return f*f;}
F hypotf(F x,F y){return sqrtf(x*x+y*y);}
template<class T>T min(T a,T b){return a<b?a:b;}
template<class T>T max(T a,T b){return a>b?a:b;}
F clamp(F a,F lo,F hi){return min(hi,max(lo,a));}
F ler(F a,F b,F k){return a+(b-a)*k;}
namespace night::lighting {F sat(F f){return clamp(f,0,1);}}
struct Canvas{
  int Save(){push();return 0;}
  void Restore(int){pop();}
  void TranslateTransform(F x,F y){translate(x,y);}
  void RotateTransform(F a){rotate(a*.017453293f);}
  void ScaleTransform(F x,F y){scale(x,y);}
} canvas,*g=&canvas;
void oval(F x,F y,F w,F h,U col,F stroke=0,int alpha=255){ellipse(x,y,w,h,col,stroke,alpha);}
void line(F x,F y,F a,F b,F w,U col=ink,int alpha=255){segment(x,y,a,b,w,col,alpha);}
void box(F x,F y,F w,F h){
  for(int i=0;i<2;i++){line(x,y+i*h,x+w,y+i*h,2);line(x+i*w,y,x+i*w,y+h,2);}
}
void curve(F x,F y,F a,F b,F d,F e,F u,F v,F w,U col=ink){
  F px=x,py=y;
  for(int i=1;i<=8;i++){
    F t=i/8.f,r=1-t;
    F nx=r*r*r*x+3*r*t*(r*a+t*d)+t*t*t*u,ny=r*r*r*y+3*r*t*(r*b+t*e)+t*t*t*v;
    line(px,py,nx,ny,w,col);px=nx;py=ny;
  }
}
#include "face.hpp"
#include "identity.hpp"
#include "skeleton.hpp"
namespace night::cast {
void poly(std::initializer_list<Point> pts,U color,F stroke=0){polygon(pts.data,pts.count,color,stroke);}
}
#include "expressions.hpp"
#include "hair.hpp"
#include "appearance.hpp"
#include "wardrobe.hpp"
using namespace night::cast;
extern "C" const F* render(int body,int head,int hairStyle,int beard,int eyes,int brows,int nose,
  int glasses,int hatStyle,int outfit,int shoes,int prop,int persona,U skin,U hairColor,U top,U pants,U accent,U shoeColor,
  F height,F width,F headSize,F stride,F tempo,int frame,int duration,int view,int action,int mood,int previous,F gaze,F speech,F turn,F tilt,F blink,int ears,int mouth,int offset,int sample,
  int shirt,int jacket,int trousers,int neckwear,U jacketColor,F reach,F goalX,F goalY){
  Character c{Species::Human,Body(body),Head(head),Hair(hairStyle),Beard(beard),Eyes(eyes),Brows(brows),Nose(nose),
    Glasses(glasses),Hat(hatStyle),Outfit(outfit),Shoes(shoes),Prop(prop),Personality(persona),
    skin,hairColor,top,pants,accent,shoeColor,height,width,headSize,stride,tempo,Ears(ears),Mouth(mouth),
    Shirt(shirt),Jacket(jacket),Trousers(trousers),Neckwear(neckwear),jacketColor};
  Cue q{frame,0,duration,0,View(view),Action(action),Mood(mood),Mood(previous),gaze,speech,mood!=previous};
  q.turn=turn;
  q.offset=offset;
  auto p=pose(c,q);
  if(reach>0){
    auto& arm=p.arms[p.hand];
    Point goal=arm.end+(Point{goalX,goalY}-arm.end)*reach;
    arm=bend(arm.root,goal,build(c).spine*.54f,p.hand?1.f:-1.f);
  }
  p.tilt+=tilt;
  if(blink>=0)p.blink=blink;
  if(q.mood==Mood::Shocked){
    F pull=night::face::ease(frame/6.f);
    p.head.x-=(p.yaw<0?-1:1)*6*pull;
    for(auto& arm:p.arms)arm.root.y-=5*pull;
  }
  // Read back the same solved pose used by human(), before the canvas transform.
  if(sample){
    static F joints[28];
    int i=0;
    for(Point v:{p.head,p.chest,p.hip,p.arms[0].joint,p.arms[1].joint,
                 p.arms[0].end,p.arms[1].end,p.legs[0].joint,p.legs[1].joint,
                 p.legs[0].end,p.legs[1].end}){
      joints[i++]=v.x; joints[i++]=v.y;
    }
    joints[i++]=p.roll; joints[i++]=p.hand; joints[i++]=p.phase;
    joints[i++]=p.blink; joints[i++]=p.look; joints[i++]=p.tilt;
    return joints;
  }
  g->RotateTransform(p.roll);
  human(c,p,q);
  return nullptr;
}
