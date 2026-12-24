#pragma once

namespace night::cast {
inline void segment(Point a,Point b,F w,U color) {line(a.x,a.y,b.x,b.y,w,color);}
inline void limb(Chain k,F w,U color) {
  for (int pass=0;pass<2;pass++) {
    F width=w+(pass?0:3.5f);
    segment(k.root,k.joint,width,pass?color:ink);
    segment(k.joint,k.end,width,pass?color:ink);
  }
}
inline void footwear(const Character& c,const Pose& p,int i) {
  auto k=p.legs[i];
  limb(k,build(c).arm*1.65f,c.pants);
  F x=k.end.x,y=k.end.y,dir=abs(p.yaw)>.4f?p.yaw:i?1.f:-1.f;
  if (c.shoes==Shoes::Boots) line(x,y,x,y-8,11,c.shoeColor);
  oval(x+3*dir,y,10,4.8f,c.shoeColor,1.9f);
  if (c.shoes==Shoes::Sneakers) line(x-5,y+2,x+6,y+2,2,0xffedcf);
  else if (c.shoes==Shoes::Formal) oval(x+6*dir,y-2,3,1,0xaea2a9);
}
inline void torso(const Character& c,const Pose& p) {
  Build b=build(c);
  F a=b.chest*(.68f+.32f*abs(p.front)),w=b.waist*(.8f+.2f*abs(p.front));
  auto o=c.outfit;
  bool coat=o==Outfit::Lab||o==Outfit::Rain;
  Point t=p.chest,h=p.hip;
  h.y+=coat?13:o==Outfit::Dress?22:4;
  if (o==Outfit::Dress) w*=1.35f;
  if (o==Outfit::Hoodie) oval(t.x,t.y,a+6,13,c.top,2);
  line(t.x,t.y,p.head.x,p.head.y,15,c.skin);
  poly({{t.x-a,t.y},{t.x+a,t.y},{h.x+w,h.y},{h.x-w,h.y}},c.top,2.5f);
  if (o==Outfit::Police || o==Outfit::Flight || o==Outfit::Suit)
    line(h.x-w,h.y-7,h.x+w,h.y-7,6,ink);
  if (p.front<-.01f) return;
  F x=t.x+a*.6f*p.yaw,y=t.y+3,xx=h.x+w*.6f*p.yaw;
  F f=max(.3f,p.front);
  if (o==Outfit::Apron||o==Outfit::Overalls||o==Outfit::Flight) {
    for (F k:{-1.f,1.f}) line(x+k*13*f,y,xx+k*8*f,h.y-8,5,c.pants);
    poly({{x-10*f,y+10},{x+10*f,y+10},{xx+w*f*.76f,h.y},{xx-w*f*.76f,h.y}},
          o==Outfit::Apron?c.accent:c.pants,1.4f);
    line(x-7*f,y+20,x+7*f,y+20,2,ink);
  } else if (o==Outfit::Lab||o==Outfit::Suit||o==Outfit::Scrubs) {
    poly({{x-11*f,y},{x+11*f,y},{x,y+24}},c.accent,1.5f);
    if (o!=Outfit::Scrubs)
      for (F k:{-1.f,1.f})
        poly({{x+k*10*f,y},{x+k*15*f,y+11},{x+k*9*f,y+12},{x,y+25}},c.top,1);
    line(x,y+24,xx,h.y,1.4f);
    if (o==Outfit::Lab) {
      line(x-12*f,y+24,x-12*f,y+15,2,0xe34548);
      line(x-15*f,y+23,x-5*f,y+23,2);
    }
  } else if (o==Outfit::Hoodie||o==Outfit::Dress) {
    curve(x-11*f,y,x-5*f,y+11,x+5*f,y+11,x+11*f,y,3,c.accent);
    if (o==Outfit::Hoodie) for (F k:{-1.f,1.f}) line(x+k*5,y+7,x+k*6,y+18,2);
  } else {
    line(x,y,xx,h.y,1.2f);
    for (F k:{.22f,.44f,.66f}) oval(ler(x,xx,k),ler(y,h.y,k),1.7f,1.7f,c.accent,1);
    if (o==Outfit::Police) {
      oval(x+10*f,y+13,4,5,c.accent,1);
      line(x-15*f,y+15,x-6*f,y+15,2);
      line(xx-4,h.y-7,xx+4,h.y-7,4,c.accent);
    }
    if (o==Outfit::Rain) line(x-17*f,y,x+17*f,y,8,0x175562);
  }
}
inline void accessory(Prop prop,Point hand,U accent) {
  auto state=g->Save();
  g->TranslateTransform(hand.x,hand.y);
  switch(prop) {
    case Prop::Tube:
      line(0,4,0,-23,10,ink); line(0,4,0,-23,7,0xc8edf7);
      line(0,4,0,-12,6,0x42d38d); line(-6,-23,6,-23,3); break;
    case Prop::Baton: line(0,6,0,-34,6,ink); line(0,-9,0,-30,2,0x996240); break;
    case Prop::Phone: case Prop::Book: {
      F w=prop==Prop::Book?11.f:6.f;
      poly({{-w,6},{-w,-21},{w,-21},{w,6}},prop==Prop::Book?0x285577:ink,2);
      line(-w+2,-17,w-2,-17,3,accent); break;
    }
    case Prop::Cup:
      oval(8,-7,6,6,accent,2);
      poly({{-9,-15},{9,-15},{7,3},{-7,3}},accent,2); break;
    case Prop::Torch:
      line(0,6,0,-20,7,ink); oval(0,-20,7,8,accent,2); oval(0,-22,4,4,0xfff9bd); break;
    default: break;
  }
  g->Restore(state);
}
inline void sleeve(const Character& c,const Pose& p,const Cue& q,int i) {
  auto arm=p.arms[i];
  limb(arm,build(c).arm*1.6f,c.top);
  auto h=arm.end;
  if (i==p.hand) {
    if (!q.hideProp) accessory(c.prop,h,c.accent);
    if (q.action==Action::Point) line(h.x,h.y,h.x+(i?11:-11),h.y,4,c.skin);
  }
  oval(h.x,h.y,6,6,c.skin,1.8f);
  oval(h.x+(i?-4:4),h.y-3,2.5f,3,c.skin,1);
}
inline void human(const Character& c,const Pose& p,const Cue& q) {
  int nearArm=p.front<-.01f?1-p.hand:p.hand;
  bool both=abs(p.yaw)<.4f||q.action==Action::Fold;
  footwear(c,p,1-nearArm); footwear(c,p,nearArm);
  if (!both) sleeve(c,p,q,1-nearArm);
  torso(c,p);
  if (both) sleeve(c,p,q,1-nearArm);
  bool raised=q.action==Action::Facepalm||q.action==Action::Drink||
    q.action==Action::Phone||q.action==Action::Scratch;
  if (!raised) sleeve(c,p,q,nearArm);
  portrait(c,p,q);
  if (raised) sleeve(c,p,q,nearArm);
}
} // namespace night::cast
