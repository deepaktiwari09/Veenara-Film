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
  int shirt,int jacket,int trousers,int neckwear,U jacketColor,F reach,F goalX,F goalY,F wind,F fabric){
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
  if(c.neckwear!=Neckwear::None || c.jacket!=Jacket::None){
    auto separate=[](Point& a,Point& b,F radius,bool pinned){
      Point d=b-a;
      F n=hypotf(d.x,d.y);
      if(n>=radius)return;
      Point shift=n>.0001f?d*((radius-n)/n):Point{radius,0};
      if(!pinned)a=a-shift*.5f;
      b=b+shift*(pinned?1.f:.5f);
    };
    Point old[7];
    Point last[5][5],prior{};
    const F stiffness=c.jacket==Jacket::Denim||c.jacket==Jacket::Biker?.86f:
      c.jacket==Jacket::Cardigan||c.jacket==Jacket::Poncho?.36f:.63f;
    Cue history=q;
    int first=max(0,frame-24);
    for(int j=first;j<=frame;j++){
      history.frame=j;
      auto past=pose(c,history);
      Point root=past.chest+Point{8,0};
      if(c.jacket!=Jacket::None){
        // Pinned shoulder row, stretch and shear constraints, with torso
        // clearance. Solve in garment space before projecting onto the cut.
        auto& mesh=p.drape;
        Point inertia=j==first?Point{0,0}:prior-root;
        prior=root;
        for(int r=0;r<=4;r++)for(int k=0;k<=4;k++){
          Point& v=mesh[r][k];
          Point rest{8.f*(k-2),12.f*r};
          if(j==first||!r){last[r][k]=v=rest;continue;}
          Point prev=v;
          F draft=wind*(.9f+.55f*sin((j+offset)*.24f+r*.8f+k*.31f));
          v=v+(v-last[r][k])*.8f+Point{draft,.58f}+inertia*.14f;
          last[r][k]=prev;
          v=v+(rest-v)*(stiffness*.16f);
        }
        auto link=[&](int r,int k,int row,int col,F length,F tension){
          Point& a=mesh[r][k];Point& b=mesh[row][col];
          Point d=b-a;
          Point correction=d*((1-length/max(.001f,hypotf(d.x,d.y)))*tension);
          if(r)a=a+correction*.5f;
          b=b-correction*(r?.5f:1.f);
        };
        for(int pass=0;pass<5;pass++)for(int r=1;r<=4;r++)for(int k=0;k<=4;k++){
          link(r-1,k,r,k,12,.93f);
          if(k){
            link(r,k-1,r,k,8,.9f);
            link(r-1,k-1,r,k,14.4222f,stiffness);
            link(r-1,k,r,k-1,14.4222f,stiffness);
          }
          Point& v=mesh[r][k];
          if(r<=2)v.x=clamp(v.x,8.f*(k-2)-r,8.f*(k-2)+r);
          v.y=max(v.y,mesh[r-1][k].y+4);
          for(int row=0;row<=r;row++)for(int col=0;col<5;col++){
            if(row==r&&col>=k)continue;
            if(r-row<=1&&abs(F(k-col))<=1)continue;
            separate(mesh[row][col],v,6.f,row==0);
          }
        }
      }
      p.cloth[0]=root;
      for(int k=1;k<=6;k++){
        Point& v=p.cloth[k];
        if(j==first)old[k]=v=root+Point{0,5.f*k};
        Point prev=v;
        F gust=wind*(1.2f+.45f*sin((j+offset)*.31f+k*.25f));
        v=v+(v-old[k])*.86f+Point{gust,1.45f};
        old[k]=prev;
      }
      for(int pass=0;pass<8;pass++)for(int k=1;k<=6;k++){
        auto& a=p.cloth[k-1];auto& b=p.cloth[k];
        Point delta=b-a;
        Point fix=delta*(1-5/max(.001f,hypotf(delta.x,delta.y)));
        if(k>1)a=a+fix*.5f;
        b=b-fix*(k==1?1.f:.5f);
        for(int i=0;i<k-1;i++)separate(p.cloth[i],b,6.5f,i==0);
      }
    }
    for(int r=0;r<=4;r++)for(int k=0;k<=4;k++)
      p.drape[r][k]=(p.drape[r][k]-Point{8.f*(k-2),12.f*r})*fabric;
    for(int k=1;k<=6;k++){
      Point rest=p.cloth[0]+Point{0,5.f*k};
      p.cloth[k]=rest+(p.cloth[k]-rest)*fabric;
    }
  }
  g->RotateTransform(p.roll);
  human(c,p,q);
  return nullptr;
}
