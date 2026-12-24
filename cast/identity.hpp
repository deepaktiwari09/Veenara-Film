#pragma once




namespace night::cast {
enum class Species { Human, Cat, Dog };
enum class Body { Average, Slim, Broad, Round, Muscular, Small, Tall, Stooped };
enum class Head { Oval, Round, Long, Wide, Square, Heart, Pear, Diamond, Oblong, Compact };
enum class Hair { Short, Messy, Bob, Bun, Bald, Curls, Ponytail, Parted, Spikes, Fringe, Long, WildLong, Waves, Braids, Ringlets, SilverMane, LongStraight, HighPony, TwinTails, Afro, Mohawk, Pixie, Dreadlocks, SidePart, Undercut, Pompadour, TopKnot, Receding, LongBraid, Feathered };
enum class Beard { None, Moustache, Full, Goatee, Stubble, Handlebar, Pencil, Walrus, Chevron, Horseshoe, Imperial, VanDyke, Chinstrap, Anchor, Pointed, Bushy, Forked, Sideburns, SoulPatch, Boxed };
enum class Eyes { Round, Narrow, Wide, Dot, Sleepy, Bright, Large, Petite, Deep, Almond, Hooded, Tall };
enum class Brows { Normal, Thick, Thin, Arched, Bushy, Slanted, Flat, Raised, Angled, Short };
enum class Nose { Button, Long, Small, Hook, Upturned, Broad, Pointed, Round };
enum class Glasses { None, Round, Square, Oval, Tiny, Oversize, HalfMoon, Reading, Goggles, Monocle };
enum class Ears { Round, Small, Large, Pointed, Low, High };
enum class Mouth { Classic, Small, Wide, Bow, Tilted, Pout, Grin, Tight, Dimple, Crooked, Full, Tiny };
enum class Hat { None, Cap, Helmet, Beanie, Crown, Fedora, TopHat, Beret, Chef, Hardhat, Sunhat, Bowler, Bucket, Visor, Fez, Mortarboard, Turban, Cowboy, Sailor, Winter, Headband };
enum class Outfit { Shirt, Lab, Police, Apron, Flight, Rain, Suit, Dress, Hoodie, Scrubs, Overalls };
enum class Shoes { Boots, Sneakers, Formal, Sandals, Slippers, HighTops, Loafers, Hiking, Rubber, Trainers, Cleats, Flats, Work, Buckle, Clogs };
enum class Prop { None, Tube, Baton, Book, Phone, Cup, Torch };
enum class Shirt { Original, Stripe, Polo, Henley, Check, Sailor, Chevron, Vneck, Bib, Pocket, Ribbed, Varsity, Band, Turtleneck, Ringer, Star, Dots, Plaid, Diagonal, Panel };
enum class Jacket { None, Blazer, Vest, Bomber, Parka, Trench, Bolero, Biker, Cardigan, Peacoat, Field, Varsity, Raincoat, Poncho, Denim, Puffer };
enum class Trousers { Straight, Cuffed, Cargo, Track, Patched, Shorts, Pinstripe, Riding, Tactical, Distressed, Flared, Joggers, Cropped, Quilted, Panel };
enum class Neckwear { None, Scarf, Tie, Bow, Lanyard, Medal, Bandana };
enum class Personality { Calm, Nervous, Confident, Angry, Lazy, Bouncy, Careful };
struct Character {
  // Identity keys and names live in the project catalog.
  Species species;
  Body body;
  Head head;
  Hair hair;
  Beard beard;
  Eyes eyes;
  Brows brows;
  Nose nose;
  Glasses glasses;
  Hat hat;
  Outfit outfit;
  Shoes shoes;
  Prop prop;
  Personality personality;
  U skin,hairColor,top,pants,accent,shoeColor;
  F height,width,headSize,stride,tempo;
  Ears ears;
  Mouth mouth;
  Shirt shirt;
  Jacket jacket;
  Trousers trousers;
  Neckwear neckwear;
  U jacketColor;
};
struct Build { F chest,waist,leg,spine,size,lean,arm; };
inline Build build(const Character& c) {
  static constexpr Build types[]={
    {21,21,50,48,1,0,6},{18,16,54,49,1,0,5},{27,22,50,50,1,0,8},
    {24,31,43,50,1,0,8},{31,20,52,52,1,0,10},{16,15,32,32,.92f,0,5},
    {22,20,62,56,1,0,6},{19,21,44,42,.98f,9,5}};
  auto b=types[int(c.body)];
  b.chest*=c.width; b.waist*=c.width; b.arm*=c.width;
  b.leg*=c.height; b.spine*=c.height; b.size*=c.headSize;
  return b;
}
struct Temper { F pace,swing,bob,lean,glance; };
inline Temper temperament(const Character& c) {
  static constexpr Temper traits[]={{1,1,1,0,0},{1.16f,.74f,1.25f,2,2},
    {1,1.2f,1,-2,0},{1.15f,1.3f,1.35f,3,0},{.75f,.65f,.65f,4,0},
    {1.2f,1.15f,1.7f,0,1},{.78f,.7f,.65f,3,.5f}};
  auto t=traits[int(c.personality)];
  t.pace*=c.tempo;
  return t;
}
enum class View { Front, Right34, Right, RearRight, Back, RearLeft, Left, Left34 };
enum class Mood { Neutral, Happy, Angry, Scared, Sad, Suspicious, Surprised, Serious,
  Crying, Worried, Disappointed, Excited, Frustrated, Smug, Embarrassed, Awkward,
  Laugh, Dizzy, Panic, Shocked, Confused, Curious, Thinking, Disgusted };
enum class Action { Idle, Walk, Run, Jump, Fall, Climb, Sit, Stand, Crawl, Sneak,
  Point, Wave, Scratch, Fold, PickUp, Throw, OpenDoor, Phone, Drink, DoubleTake,
  JawDrop, Facepalm, Slip, Glance, Shake, Realize, Faint, Talk };
struct Point {
  F x=0,y=0;
  Point operator+(Point b) const {return {x+b.x,y+b.y};}
  Point operator-(Point b) const {return {x-b.x,y-b.y};}
  Point operator*(F k) const {return {x*k,y*k};}
};
struct Cue {
  int frame=0,start=0,duration=30,offset=0;
  View view=View::Front;
  Action action=Action::Idle;
  Mood mood=Mood::Neutral,previous=Mood::Neutral;
  F gaze=0,speech=0;
  bool transition=false,reach=false,hideProp=false;
  Point target{};
  // Optional turn in eighths, continuous across the 7 -> 0 seam.
  F turn=0;
};
inline F progress(const Cue& cue) {
  return lighting::sat(F(cue.frame-cue.start)/max(1,cue.duration));
}
} // namespace night::cast
