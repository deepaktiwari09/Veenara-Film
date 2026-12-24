#pragma once

namespace night::cast {
inline constexpr const wchar_t* moods[]={
  L"Neutral",L"Happy",L"Angry",L"Scared",L"Sad",L"Suspicious",L"Surprised",L"Serious",
  L"Crying",L"Worried",L"Disappointed",L"Excited",L"Frustrated",L"Smug",L"Embarrassed",
  L"Awkward",L"Laugh",L"Dizzy",L"Panic",L"Shocked",L"Confused",L"Curious",L"Thinking",L"Disgusted"};
inline face::Shape shape(Mood m) {
  // Match the original eleven face channels and preserve the original six poses.
  static constexpr face::Shape extra[]={
    {7,0,0,1.35f,0,10,8,0,0,-3,0},{-2,3,0,.8f,0,0,13,0,0,0,0},
    {5,-8,0,.08f,-12,17,16,0,0,5,1},{4,-7,1,1,-6,2,12,1,3,2,0},
    {-2,-4,0,.45f,-5,0,13,0,-3,7,0},{7,1,0,1.3f,14,19,19,0,0,-4,1},
    {-4,8,0,.14f,-9,7,17,2,0,5,0},{0,2,5,.48f,8,0,12,-6,4,-6,0},
    {4,-4,2,.7f,4,0,8,2,-5,6,1},{2,-2,5,1,4,6,15,4,4,4,0},
    {6,1,0,.02f,15,25,20,0,0,-8,1},{3,-2,5,1.2f,-1,6,12,-4,0,9,0},
    {9,-6,0,1.6f,-8,23,18,0,0,4,0},{10,1,0,1.65f,0,24,10,0,0,-6,0},
    {2,1,9,.9f,-3,0,10,5,-2,10,0},{6,0,6,1.12f,3,0,9,0,4,-8,0},
    {0,2,6,.65f,0,0,8,-3,5,7,0},{-3,5,4,.46f,-9,5,12,6,-5,-6,0}};
  return int(m)<6 ? face::shapes[int(m)] : extra[int(m)-6];
}
inline face::Shape expression(const Cue& q) {
  auto out=shape(q.mood);
  if (q.transition) {
    auto from=shape(q.previous);
    F k=face::bounce(max(0,q.frame-q.start));
    for (int i=0;i<11;i++) out[i]=ler(from[i],out[i],k);
  }
  out[5]+=14*lighting::sat(q.speech);
  if (q.action==Action::JawDrop) out[5]+=18*sin(progress(q)*3.14159f);
  return out;
}
inline void features(const Character& c,const Pose& p,const Cue& q,const face::Shape& e) {
  F side=p.yaw, span=.43f+.57f*abs(p.front),cx=side*(abs(side)>.94f?22.f:18.f);
  bool profile=abs(side)>.94f;
  F eyeY=-1, size=c.eyes==Eyes::Wide?1.2f:c.eyes==Eyes::Narrow?.73f:1;
  constexpr F eyeWidth[]={6,6,6,3,7,7,8,4,5,8,6,5};
  constexpr F eyeHeight[]={1,1,1,.55f,.5f,1.2f,1.35f,.78f,.84f,.72f,.66f,1.4f};
  F open=clamp(e[3],0.f,1.75f)*(1-p.blink)*size*eyeHeight[int(c.eyes)];
  F stroke=c.brows==Brows::Thick?4:c.brows==Brows::Thin?1.6f:2.7f;
  for (F sign:{-1.f,1.f}) {
    if (profile && sign*side>0) continue;
    F x=cx+sign*13*span,y=eyeY;
    F brow=max(-16.f,y-11-e[0]*.49f-sign*e[2]*.45f);
    F skew=e[1]*.4f;
    if(c.brows==Brows::Raised)brow-=4;
    if(c.brows==Brows::Bushy)stroke=5.5f;
    if(c.brows==Brows::Slanted)skew+=4;
    if(c.brows==Brows::Angled)skew-=4;
    F arch=c.brows==Brows::Arched?6:c.brows==Brows::Flat?0:1.5f;
    F length=c.brows==Brows::Short?4:7;
    curve(x-sign*length,brow+skew,x-sign*3,brow-arch,x+sign*3,brow-arch,x+sign*length,brow-skew,stroke);
    if (e[10]>.3f) oval(x+sign*2,8,6,3,0xef7670,0,110);
    if (open<.18f) {
      F arch=e[4]>0?-4.f:4.f;
      curve(x-5,y,x-3,y+arch,x+3,y+arch,x+5,y,2);
    } else if (q.mood==Mood::Dizzy) {
      for (F k:{-1.f,1.f}) line(x-4,y+k*4,x+4,y-k*4,2);
    } else {
      oval(x,y,eyeWidth[int(c.eyes)],6*open,0xfff9e8,1.1f);
      F dx=clamp(.42f*e[8]+p.look,-3.f,3.f);
      oval(x+dx,y,q.mood==Mood::Shocked?1.65f:2.9f,min(4.6f,open*5),ink);
      if (open>.5f) oval(x+dx+.9f,y-1.3f,.93f,.93f,0xffffff);
    }
    if (q.mood==Mood::Crying) line(x,y+3,x+sign*2,y+16,3,0x69c9ee);
    if (c.glasses!=Glasses::None && !(c.glasses==Glasses::Monocle&&sign<0&&!profile)) {
      if(c.glasses==Glasses::Square)box(x-9,y-7,18,14);
      else if(c.glasses==Glasses::Reading)box(x-10,y+1,20,8);
      else if(c.glasses==Glasses::HalfMoon)curve(x-10,y,x-9,y+13,x+9,y+13,x+10,y,2);
      else {
        F r=c.glasses==Glasses::Tiny?7:c.glasses==Glasses::Oversize?13:10;
        oval(x,y,r,c.glasses==Glasses::Oval?7:r,0xaee6f6,c.glasses==Glasses::Goggles?4:1.8f,32);
      }
      line(x-6,y-3,x-3,y-6,1.5f,0xffffff,190);
    }
  }
  if (c.glasses!=Glasses::None && c.glasses!=Glasses::Monocle && !profile) line(cx-4,eyeY,cx+4,eyeY,1.6f);
  F n=cx+side*5,dir=side<0?-1.f:1.f;
  if (c.nose!=Nose::Small) {
    F tip=n+dir*(c.nose==Nose::Long?8:4);
    if(c.nose==Nose::Broad||c.nose==Nose::Round)oval(n,6,c.nose==Nose::Broad?6:4,4,c.skin,1);
    else if(c.nose==Nose::Pointed)poly({{n,0},{n+dir*8,6},{n,8}},c.skin,1);
    else curve(n,1,n+dir*2,5,tip,c.nose==Nose::Hook?14:c.nose==Nose::Upturned?1:7,n,8,1.6f,0x8b4938);
  }
  if (c.beard==Beard::Full)
    curve(-27,12,-18,36,18,36,27,12,11,c.hairColor);
  if (c.beard==Beard::Goatee) poly({{cx-7,24},{cx+6,24},{cx+1,35}},c.hairColor,1);
  if (c.beard==Beard::Stubble)
    for (int j=-5;j<=5;j++) line(j*3.f,26-.2f*j*j,j*3.f+1,24-.2f*j*j,1,c.hairColor);
  F w=max(3.f,e[6]*.55f)*span,y=17,tilt=e[7]*.4f,smile=e[4]*.42f;
  constexpr F widths[]={1,.7f,1.5f,1.2f,1,.83f,1.46f,.9f,1.15f,1.25f,1.3f,.5f};
  w*=widths[int(c.mouth)];
  if(c.mouth==Mouth::Tilted||c.mouth==Mouth::Crooked)tilt+=3;
  if(c.mouth==Mouth::Bow||c.mouth==Mouth::Grin)smile+=4;
  if(c.mouth==Mouth::Pout)smile-=3;
  if(c.mouth==Mouth::Full)oval(cx,y,w+1,4,0xb85246);
  if(c.mouth==Mouth::Dimple)oval(cx+w+2,y,1,2,ink);
  if (e[5]>3) {
    F r=min(8.f,e[5]*.36f);
    oval(cx,y,w,r,0x552031,1.5f);
    if (r>4) oval(cx,y+r*.46f,w*.64f,r*.32f,0xef806b);
    if (smile>0) line(cx-w*.7f,y-r*.5f,cx+w*.7f,y-r*.5f,2,0xfffbea);
  } else curve(cx-w,y-tilt,cx-w*.5f,y+smile,cx+w*.5f,y+smile,cx+w,y+tilt,2);
  if (c.beard==Beard::Moustache)
    for (F k:{-1.f,1.f}) curve(cx,10,cx+k*7,8,cx+k*8,14,cx+k*14,11,5,c.hairColor);
  if(c.beard>=Beard::Handlebar&&c.beard<=Beard::VanDyke){
    constexpr F styles[][3]={{19,4,5},{11,11,2},{15,16,8},{13,14,5},{12,24,4},{16,1,3},{12,8,4}};
    auto v=styles[int(c.beard)-5];
    for(F k:{-1.f,1.f})curve(cx,10,cx+k*6,7,cx+k*11,18,cx+k*v[0],v[1],v[2],c.hairColor);
  }
  if(c.beard==Beard::VanDyke||c.beard==Beard::Pointed)poly({{cx-10,24},{cx+10,24},{cx,c.beard==Beard::Pointed?46.f:36.f}},c.hairColor,1);
  if(c.beard==Beard::Chinstrap||c.beard==Beard::Boxed||c.beard==Beard::Bushy)
    curve(-30,7,-25,41,25,41,30,7,c.beard==Beard::Chinstrap?4:c.beard==Beard::Boxed?9:16,c.hairColor);
  if(c.beard==Beard::SoulPatch||c.beard==Beard::Anchor)oval(cx,26,4,5,c.hairColor);
  if(c.beard==Beard::Anchor)curve(cx-12,26,cx-5,35,cx+5,35,cx+12,26,4,c.hairColor);
  if(c.beard==Beard::Forked)for(F k:{-1.f,1.f})poly({{cx,24},{cx+k*18,21},{cx+k*9,44}},c.hairColor,1);
  if(c.beard==Beard::Sideburns)for(F k:{-1.f,1.f})line(k*30,-8,k*28,16,6,c.hairColor);
}
} // namespace night::cast
