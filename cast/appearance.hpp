#pragma once

namespace night::cast {
inline void hair(const Character& c,const Pose& p) {
  U h=c.hairColor;
  if (customHair(c,p)) return;
  if (c.hair==Hair::Bald) return;
  F x=p.yaw*8;
  if (p.front<-.01f) {
    oval(0,-4,35,32,h,2);
    for (int j=-1;j<=1;j++) curve(-16+10*j,-10,-12+10*j,0,-8+10*j,7,-1+10*j,12,1.4f,ink);
  }
  if (c.hair==Hair::Messy || c.hair==Hair::Spikes) {
    F k=c.hair==Hair::Messy?1.f:.65f;
    poly({{-31,-8},{-42*k,-22},{-29,-22},{-37,-38},{-15,-33},{-20,-49},
          {-2,-36},{11,-48},{14,-35},{33,-40},{30,-28},{40,-25},{32,-9},
          {24,-20},{8,-24},{-8,-20},{-21,-24}},h,2);
  } else if (c.hair==Hair::Curls) {
    for (int j=-4;j<=4;j++) oval(j*8.f,-31+1.1f*j*j,9,10,h,1.6f);
  } else {
    oval(0,-25,31,12,h,2);
    if (c.hair==Hair::Bob)
      for (int i:{-1,1}) oval(i*31.f,-1,6,25,h,1.8f);
    if (c.hair==Hair::Fringe)
      for (int i=-2;i<=2;i++) poly({{i*10.f-6,-23},{i*10.f+6,-23},{i*10.f,-11}},h);
    if (c.hair==Hair::Parted) curve(x-14,-34,x-10,-18,x+8,-14,x+20,-21,6,h);
    if (c.hair==Hair::Bun) oval(-p.yaw*19,-39,14,12,h,2);
    curve(-23,-26,-18,-33,-9,-33,-3,-33,1.4f,0xffeee2);
  }
}
inline void hat(const Character& c,const Pose& p) {
  F x=p.yaw*20;
  switch (c.hat) {
    case Hat::Cap:
      oval(0,-31,36,15,c.top,2);
      line(-32,-23,32,-23,6,ink);
      if (p.front>-.01f) {
        oval(x,-22,25,3,c.pants,2);
        poly({{x-5,-37},{x+5,-37},{x+4,-30},{x,-27},{x-4,-30}},c.accent,1);
      }
      break;
    case Hat::Helmet:
      oval(0,-26,36,17,c.pants,2);
      line(-32,-18,32,-18,6,c.accent);
      for (int i:{-1,1}) oval(i*32.f,-1,6,14,c.top,2);
      if (p.front>-.01f) curve(-31,7,-29,21,-22,21,-13,20,3);
      break;
    case Hat::Beanie:
      oval(0,-25,34,17,0x2178ae,2);
      line(-32,-18,32,-18,10,0x17648c);
      for (int i=-5;i<=5;i++) line(i*6.f,-22,i*6.f+1,-14,1,ink);
      oval(0,-43,6,6,0x2487ad,2); break;
    case Hat::Crown:
      poly({{-28,-17},{-32,-41},{-14,-29},{0,-47},{14,-29},{32,-41},{28,-17}},c.accent,2);
      oval(x,-25,4,5,0xe04c55,1); break;
    default: break;
  }
}
inline void portrait(const Character& c,const Pose& p,const Cue& q) {
  auto e=expression(q);
  auto state=g->Save();
  g->TranslateTransform(p.head.x,p.head.y);
  g->RotateTransform(p.tilt+e[9]*.65f);
  F rx=c.head==Head::Long?.9f:c.head==Head::Wide?1.12f:1;
  F ry=c.head==Head::Round?.95f:c.head==Head::Long?1.09f:1;
  if(c.head==Head::Oblong){rx=.86f;ry=1.13f;}
  if(c.head==Head::Compact){rx=.92f;ry=.85f;}
  g->ScaleTransform(p.size*rx,p.size*ry);
  mane(c,p);
  if (c.hair==Hair::Ponytail) {
    F x=-p.yaw*36;
    curve(x,-21,x-9,0,x+12*sin(p.phase),23,x+5,45,14,c.hairColor);
  }
  for (F sign:{-1.f,1.f})if(sign*p.yaw<.55f){
    F ear=c.ears==Ears::Small?4:c.ears==Ears::Large?9:6;
    F y=c.ears==Ears::Low?9:c.ears==Ears::High?-4:3;
    if(c.ears==Ears::Pointed)poly({{sign*29,-2},{sign*45,-9},{sign*36,10},{sign*29,8}},c.skin,2);
    else oval(sign*33,y,ear,ear+2,c.skin,2);
  }
  oval(0,0,34,34,c.skin,2.5f);
  if(c.head==Head::Heart)poly({{-27,18},{0,40},{27,18}},c.skin);
  if(c.head==Head::Pear)oval(0,14,37,22,c.skin);
  if(c.head==Head::Diamond)poly({{-38,1},{0,-36},{38,1},{0,38}},c.skin);
  if (c.head==Head::Square) {
    poly({{-34,-1},{-32,25},{-22,33},{22,33},{32,25},{34,-1}},c.skin,2);
    line(-32,-1,32,-1,4,c.skin);
  }
  if (c.hat==Hat::None || p.front<-.01f || c.hair>=Hair::Long) hair(c,p);
  hat(c,p);
  if (p.front>=-.01f) features(c,p,q,e);
  g->Restore(state);
}
} // namespace night::cast
