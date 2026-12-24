#pragma once


namespace night::face {
enum Mood { Neutral, Happy, Angry, Scared, Sad, Suspicious };
inline const wchar_t *names[] = {L"Neutral", L"Happy", L"Angry",
                                 L"Scared",  L"Sad",   L"Suspicious"};
// Brow rise, slope, asymmetry, eye openness, smile, jaw, mouth width,
// mouth tilt, gaze, head tilt and cheek elevation.
struct Shape { F values[11]; F& operator[](int i){return values[i];} F operator[](int i)const{return values[i];} };
inline constexpr Shape shapes[] = {{0, 0, 0, 1, 0, 0, 10, 0, 0, 0, 0},
                                   {4, 1, 0, .02f, 17, 12, 18, 0, 0, -4, 1},
                                   {-4, 8, 0, .72f, -7, 3, 14, 0, 0, 3, 0},
                                   {8, -4, 0, 1.6f, -2, 19, 10, 0, 0, -3, 0},
                                   {2, -8, 0, .8f, -10, 0, 12, 0, 0, 5, 0},
                                   {1, 2, 8, .50f, 2, 0, 9, -4, -5, -6, 0}};
struct Pose {
  Shape shape;
  F turn = 0, blink = 0, look = 0, pop = 1;
};
inline F ease(F x) {
  x = clamp(x, 0.f, 1.f);
  return x * x * (3 - 2 * x);
}
inline F bounce(int t) {
  if (t <= 5)
    return 1.22f * ease(t / 5.f);
  if (t <= 9)
    return ler(1.22f, .94f, ease((t - 5) / 4.f));
  return ler(.94f, 1, ease((t - 9) / 5.f));
}
inline int blink_start(int index) {
  constexpr int gaps[] = {96, 106, 108, 111, 95, 117};
  int t = index / 6 * 633;
  for (int j = 0; j <= index % 6; j++)
    t += gaps[j];
  return t;
}
inline F blinking(int f) {
  int i = max(0, f / 633 * 6 - 1);
  while (blink_start(i) < f - 6)
    i++;
  int dt = f - blink_start(i);
  return dt < 0 ? 0 : dt < 2 ? ease(dt / 2.f) : 1 - ease((dt - 3) / 3.f);
}

}
