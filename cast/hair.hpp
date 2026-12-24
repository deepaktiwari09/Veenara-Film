namespace night::cast {
// Side locks and trailing volume follow the same head transform in all views.
void mane(const Character& c,const Pose& p){
  auto h=c.hair;
  if(h<Hair::Long)return;
  F swing=sin(p.phase)*5,back=-p.yaw*27;
  for(F side:{-1.f,1.f}){
    F x=side*29-p.yaw*5;
    if(h==Hair::LongBraid||h==Hair::Braids||h==Hair::Dreadlocks){
      if(h==Hair::LongBraid&&side>0)continue;
      int n=h==Hair::Dreadlocks?4:1;
      for(int k=0;k<n;k++)for(int i=0;i<10;i++)
        oval(x+side*(k*5+(i%2)*3)+swing*i*.1f,-10+i*(9-k*.7f),n>1?4:7,7,c.hairColor,1);
    }else if(h==Hair::HighPony||h==Hair::TwinTails){
      if(h==Hair::HighPony&&side>0)continue;
      curve(x,-28,x+side*34,-48,x+side*13,32,x+side*25+swing,50,16,c.hairColor);
      oval(x,-27,6,6,c.accent,1);
    }else if(h<=Hair::LongStraight){
      F amp=h==Hair::LongStraight?0:h==Hair::Long?3:h==Hair::WildLong?13:8;
      F end=x+side*(amp+3)+swing+back*.32f;
      F a=x+side*(amp+10),b=end-side*amp;
      if(h==Hair::Ringlets){
        for(int i=0;i<11;i++)oval(ler(x,end,i*.1f)+side*sin(i*2)*5,-14+i*8,10-i*.35f,10,c.hairColor,1.4f);
      }else{
        curve(x,-19,a,7,b,46,end,65,25,ink);
        curve(x,-19,a,7,b,46,end,65,22,c.hairColor);
        poly({{end-10,64},{end+10,62},{end+side*10,84},{end,76},{end-side*3,81}},c.hairColor);
        U glint=((c.hairColor&0xfefefe)>>1)+0x48465c;
        curve(x,-19,a,5,b,42,end,65,1.6f,glint);
        curve(x+side*6,-10,a+side*5,6,b+side*6,31,end+side*4,48,1,glint);
      }
      if(p.front<-.01f)oval(back*.5f,15,34,50,c.hairColor);
    }
  }
}
bool customHair(const Character& c,const Pose& p){
  auto h=c.hair;
  if(h<Hair::Long)return false;
  U color=c.hairColor;
  if(p.front<-.01f)oval(0,0,35,36,color,2);
  if(h==Hair::Afro){oval(0,-28,48,32,color,2);for(int i=-5;i<=5;i++)oval(i*9,-54+i*i*1.4f,10,10,color);}
  else if(h==Hair::Mohawk)oval(p.yaw*9,-33,11,23,color,2);
  else if(h==Hair::Receding){for(int i:{-1,1})oval(i*28,-11,7,16,color,1);}
  else if(h==Hair::WildLong||h==Hair::Feathered){
    oval(0,-26,34,13,color,2);
    for(int i=-3;i<=3;i++){
      F x=i*10,y=-24+i*i*.85f;
      poly({{x-9,y},{x*1.36f-6,y-(h==Hair::WildLong?26:13)+sin(i*4)*5},{x+8,y}},color);
    }
  }else{
    F lift=h==Hair::Pompadour?12:h==Hair::Pixie?-5:0;
    oval(0,-26-lift*.5f,h==Hair::Undercut?23:32,12+lift*.5f,color,2);
    if(h==Hair::TopKnot)oval(-p.yaw*12,-45,12,11,color,2);
    if(h==Hair::SidePart||h==Hair::Waves||h==Hair::SilverMane)
      curve(-28,-16,-14,-38,6,-10,31,-24,10,color);
    if(h==Hair::SilverMane)for(int i=-2;i<=2;i++)line(i*9,-32,i*9+6,-24,2,0xeeeefa);
    if(h==Hair::Ringlets)for(int i=-3;i<=3;i++)oval(i*9,-23,6,7,color,1);
  }
  curve(-22,-27,-13,-33,-8,-34,-4,-32,2,((color&0xfefefe)>>1)+0x48465c);
  return true;
}
}
