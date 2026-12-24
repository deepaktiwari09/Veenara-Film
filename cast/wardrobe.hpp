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
  F w=build(c).arm*1.65f;
  limb(k,w,c.pants);
  auto mark=[&](F at,F width,U color){
    Point v=k.joint+(k.end-k.joint)*at;
    line(v.x-w*.42f,v.y,v.x+w*.42f,v.y,width,color);
  };
  switch(c.trousers){
    case Trousers::Cuffed: mark(.74f,5,c.accent);break;
    case Trousers::Cargo: oval(k.joint.x+(i?4:-4),k.joint.y-6,5,7,c.pants,2);break;
    case Trousers::Track: segment(k.root,k.joint,2,c.accent); segment(k.joint,k.end,2,c.accent);break;
    case Trousers::Patched: oval(k.joint.x,k.joint.y,5,6,c.accent,1);break;
    case Trousers::Shorts: segment(k.joint,k.end,w*.8f,c.skin);mark(0,4,c.pants);break;
    case Trousers::Pinstripe: segment(k.root,k.joint,1,ink);segment(k.joint,k.end,1,ink);break;
    case Trousers::Riding: segment(k.joint,k.end,w,c.shoeColor);mark(.12f,3,ink);break;
    case Trousers::Tactical: mark(.06f,8,ink);mark(.06f,3,c.accent);break;
    case Trousers::Distressed: mark(.12f,2,c.skin);mark(.27f,1,c.skin);break;
    case Trousers::Flared: poly({{k.joint.x-w*.4f,k.joint.y},{k.joint.x+w*.4f,k.joint.y},{k.end.x+w,k.end.y},{k.end.x-w,k.end.y}},c.pants,1);break;
    case Trousers::Joggers: mark(.72f,6,ink);mark(.72f,2,c.pants);break;
    case Trousers::Cropped: segment(k.joint+(k.end-k.joint)*.54f,k.end,w*.72f,c.skin);break;
    case Trousers::Quilted: for(F n:{.1f,.3f,.5f,.7f}) mark(n,1,ink);break;
    case Trousers::Panel: segment(k.root,k.joint,w*.58f,c.accent);break;
    default: break;
  }
  F x=k.end.x,y=k.end.y,dir=abs(p.yaw)>.4f?p.yaw:i?1.f:-1.f;
  if (c.shoes==Shoes::Boots) line(x,y,x,y-8,11,c.shoeColor);
  oval(x+3*dir,y,10,4.8f,c.shoeColor,1.9f);
  if (c.shoes==Shoes::Sneakers) line(x-5,y+2,x+6,y+2,2,0xffedcf);
  else if (c.shoes==Shoes::Formal) oval(x+6*dir,y-2,3,1,0xaea2a9);
  using S=Shoes;
  switch(c.shoes){
    case S::Sandals: oval(x+3*dir,y-1,8,3,c.skin);line(x+3*dir,y-4,x+6*dir,y+1,3,c.shoeColor);break;
    case S::Slippers: oval(x+7*dir,y-3,6,4,c.accent,1);break;
    case S::HighTops: line(x,y,x,y-10,10,c.shoeColor);line(x-4,y-9,x+4,y-9,3,c.accent);break;
    case S::Loafers: line(x-3,y-3,x+5,y-3,2,c.accent);break;
    case S::Hiking: for(int j=0;j<3;j++)line(x-3+j*3,y-5,x-1+j*3,y,1.4f,c.accent);break;
    case S::Rubber: line(x,y,x,y-14,12,c.shoeColor);line(x-6,y-15,x+6,y-15,3,ink);break;
    case S::Trainers: line(x-5*dir,y,x+3*dir,y+2,2,c.accent);line(x+3*dir,y+2,x+9*dir,y-2,2,c.accent);break;
    case S::Cleats: for(int i=-1;i<=1;i++)oval(x+3*dir+i*5,y+4,1.6f,2,ink);break;
    case S::Flats: oval(x-2*dir,y-3,5,2,c.skin);break;
    case S::Work: oval(x+9*dir,y,5,4,0x9fa8ae,1);break;
    case S::Buckle: oval(x,y-2,3,3,c.accent,1);oval(x,y-2,1,1,ink);break;
    case S::Clogs: line(x-5,y+3,x+8,y+3,3,0xbe8738);oval(x+7*dir,y-3,6,4,c.shoeColor,1);break;
    default:break;
  }
}
inline void layers(const Character& c,const Pose& p,F a,F w,Point t,Point h) {
  F x=t.x,y=t.y,b=h.y,tail=clamp((p.cloth[6].x-p.cloth[0].x)*.45f,-10.f,10.f);
  U v=c.accent,j=c.jacketColor;
  auto stripe=[&](F q,F weight,U col){
    F mid=ler(x,h.x,q),r=ler(a,w,q)*.88f;
    line(mid-r,ler(y,b,q),mid+r,ler(y,b,q),weight,col);
  };
  if(p.front>=0){
    switch(c.shirt){
      case Shirt::Stripe: for(F n:{.2f,.4f,.6f,.8f})stripe(n,3,v);break;
      case Shirt::Polo: poly({{x-9,y},{x+9,y},{x,y+13}},v,1);break;
      case Shirt::Henley: line(x,y,x,y+21,5,v);for(int i=1;i<=3;i++)oval(x,y+6*i,1,1,ink);break;
      case Shirt::Check: case Shirt::Plaid:
        for(F n:{.25f,.5f,.75f})stripe(n,c.shirt==Shirt::Check?1:4,v);
        for(F n:{-.5f,0.f,.5f})line(x+a*n,y,h.x+w*n,b,1,ink);break;
      case Shirt::Sailor: for(F n:{-1.f,1.f})line(x+n*a*.72f,y+1,x,y+21,5,v);break;
      case Shirt::Chevron: for(F n:{-1.f,1.f})line(x+n*a*.75f,y+10,x,y+21,4,v);break;
      case Shirt::Vneck: poly({{x-7,y},{x+7,y},{x,y+9}},c.skin,1);break;
      case Shirt::Bib: oval(x,y+13,a*.44f,12,v,1);break;
      case Shirt::Pocket: poly({{x+1,y+9},{x+a*.8f,y+9},{x+a*.6f,y+20},{x+1,y+18}},v,1);break;
      case Shirt::Ribbed: for(int i=-3;i<=3;i++)line(x+i*a*.23f,y+1,h.x+i*w*.23f,b-2,1,v);break;
      case Shirt::Varsity: stripe(.78f,4,v);stripe(.9f,2,v);break;
      case Shirt::Band: stripe(.38f,9,v);break;
      case Shirt::Turtleneck: line(x-8,y-4,x+8,y-4,9,c.top);break;
      case Shirt::Ringer: curve(x-9,y,x-7,y+12,x+7,y+12,x+9,y,4,v);break;
      case Shirt::Star: for(int i=0;i<5;i++)line(x,y+16,x+8*sin(i*1.257f),y+16-8*cos(i*1.257f),3,v);break;
      case Shirt::Dots: for(int i=-1;i<=1;i++)for(int k=1;k<=3;k++)oval(x+i*a*.5f,y+8*k,2,2,v);break;
      case Shirt::Diagonal: line(x-a*.8f,y+6,h.x+w*.8f,b-6,5,v);break;
      case Shirt::Panel: line(x,y+4,h.x,b-4,8,v);break;
      default:break;
    }
  }
  if(c.jacket!=Jacket::None){
    using J=Jacket; auto o=c.jacket;
    F hem=o==J::Bolero?y+20:o==J::Trench?b+18:o==J::Parka?b+10:o==J::Raincoat?b+14:b;
    if(o==J::Parka||o==J::Raincoat)oval(x,y,a+6,10,j,2);
    for(F side:{-1.f,1.f}){
      F edge=x+side*a,base=h.x+side*(w+(o==J::Poncho?13:3));
      F inner=h.x+side*(p.front<0?0:o==J::Vest?9:4);
      Point panel[5][3];
      for(int r=0;r<=4;r++)for(int k=0;k<=2;k++){
        F q=r*.25f,u=k*.5f;
        F left=ler(x+side*(p.front<0?0:8),inner,q);
        panel[r][k]=Point{ler(left,ler(edge,base,q),u),ler(y,hem,q)}+p.drape[r][2+int(side)*k]*min(1.f,abs(hem-y)/48);
      }
      auto seam=[&](Point a,Point b,F width){line(a.x,a.y,b.x,b.y,width,ink);};
      for(int r=1;r<=4;r++){
        auto& top=panel[r-1];auto& row=panel[r];
        poly({top[0],top[1],top[2],row[2],row[1],row[0]},j);
        seam(top[0],row[0],1.5f);seam(top[2],row[2],1.5f);
        for(int k=0;k<2;k++){
          if(r==1)seam(top[k],top[k+1],1.5f);
          if(r==4||o==J::Puffer)seam(row[k],row[k+1],1.3f);
          else line(row[k].x,row[k].y,row[k+1].x,row[k+1].y,.9f,j);
        }
      }
      if(o==J::Blazer||o==J::Peacoat)poly({{edge,y},{x+side*6,y},{x+side*6,y+22}},v,1);
      if(o==J::Field||o==J::Denim)oval(x+side*a*.67f,y+(o==J::Field?24:11),4,5,j,1);
      if(o==J::Cardigan||o==J::Peacoat)for(int k=1;k<=3;k++)oval(x+side*8,y+9*k,1.7f,1.7f,v);
    }
    if(o==J::Bomber||o==J::Varsity||o==J::Trench)stripe(.9f,o==J::Trench?5:3,o==J::Varsity?v:ink);
    if(o==J::Biker)line(x-a*.7f,y+4,h.x+w*.4f,b-5,3,v);
  }
  if(p.front<0)return;
  switch(c.neckwear){
    case Neckwear::Scarf:
      line(x-12,y,x+12,y,8,v);
      for(int i=1;i<=6;i++){
        Point a=p.cloth[i-1],b=p.cloth[i];
        line(a.x,a.y,b.x,b.y,7,v);
      }break;
    case Neckwear::Tie: poly({{x,y},{x+4,y+20},{x,y+25},{x-4,y+20}},v,1);break;
    case Neckwear::Bow: for(F n:{-1.f,1.f})poly({{x,y+4},{x+n*10,y-1},{x+n*10,y+9}},v,1);break;
    case Neckwear::Lanyard:case Neckwear::Medal:
      for(F n:{-1.f,1.f})line(x+n*9,y,x+tail,y+17,2,v);
      if(c.neckwear==Neckwear::Medal)oval(x+tail,y+18,5,5,0xffcb44,1);
      else poly({{x+tail-5,y+16},{x+tail+5,y+16},{x+tail+5,y+26},{x+tail-5,y+26}},0xfff3ce,1);break;
    case Neckwear::Bandana: poly({{x-13,y},{x+13,y},{x+tail,y+16}},v,1);break;
    default:break;
  }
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
  if (p.front<-.01f) {layers(c,p,a,w,t,h);return;}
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
  layers(c,p,a,w,t,h);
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
  limb(arm,build(c).arm*1.6f,c.jacket==Jacket::None||c.jacket==Jacket::Vest?c.top:c.jacketColor);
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
