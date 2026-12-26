#version 300 es
out vec2 uv; out vec2 p;
uniform float uFlip;
void main(){
  vec2 c = vec2(float((gl_VertexID & 1) << 2), float((gl_VertexID & 2) << 1));
  uv = c * 0.5; p = uv * vec2(1000.0, 800.0);
  vec2 q = c - 1.0;
  gl_Position = vec4(q.x, uFlip > 0.5 ? -q.y : q.y, 0.0, 1.0);
}
//////////
#version 300 es
precision highp float ; precision highp int ; precision highp sampler2D ; precision highp sampler2DArray ; 
#define PI 3.14159265359
const vec2 BOARD = vec2 ( 1000.0 , 800.0 ) ; 
float pick_(bool k, float a, float b){ return k ? a : b; }
int pick_(bool k, int a, int b){ return k ? a : b; }
uint pick_(bool k, uint a, uint b){ return k ? a : b; }
bool pick_(bool k, bool a, bool b){ return k ? a : b; }
vec2 pick_(bool k, vec2 a, vec2 b){ return k ? a : b; }
vec3 pick_(bool k, vec3 a, vec3 b){ return k ? a : b; }
vec4 pick_(bool k, vec4 a, vec4 b){ return k ? a : b; }
ivec2 pick_(bool k, ivec2 a, ivec2 b){ return k ? a : b; }
ivec3 pick_(bool k, ivec3 a, ivec3 b){ return k ? a : b; }
ivec4 pick_(bool k, ivec4 a, ivec4 b){ return k ? a : b; }
mat2 pick_(bool k, mat2 a, mat2 b){ return k ? a : b; }
bool and_(bool a, bool b){ return a && b; } bool or_(bool a, bool b){ return a || b; }
float ramp_ ( float a , float b , float x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
vec2 ramp_ ( float a , float b , vec2 x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
vec3 ramp_ ( float a , float b , vec3 x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
vec4 ramp_ ( float a , float b , vec4 x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
vec2 ramp_ ( vec2 a , vec2 b , vec2 x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
vec3 ramp_ ( vec3 a , vec3 b , vec3 x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
vec4 ramp_ ( vec4 a , vec4 b , vec4 x ) {
x = clamp ( ( x - a ) / ( b - a ) , 0.0 , 1.0 );
return x * x * ( 3.0 - 2.0 * x );
}
float power_ ( float x , float y ) {
return pow ( abs ( x ) , y );
}
vec2 power_ ( vec2 x , vec2 y ) {
return pow ( abs ( x ) , y );
}
vec3 power_ ( vec3 x , vec3 y ) {
return pow ( abs ( x ) , y );
}
vec4 power_ ( vec4 x , vec4 y ) {
return pow ( abs ( x ) , y );
}
vec2 unit_ ( vec2 v ) {
float l  = dot ( v , v );
return l > 0.0 ? v * inversesqrt ( l ) : vec2 ( 0.0 );
}
vec3 unit_ ( vec3 v ) {
float l  = dot ( v , v );
return l > 0.0 ? v * inversesqrt ( l ) : vec3 ( 0.0 );
}
vec4 unit_ ( vec4 v ) {
float l  = dot ( v , v );
return l > 0.0 ? v * inversesqrt ( l ) : vec4 ( 0.0 );
}

#define smoothstep(a, b, x) ramp_(a, b, x)

#define pow(x, y) power_(x, y)

#define normalize(v) unit_(v)
uint pcg ( uint v ) {
uint s  = v * 747796405u + 2891336453u;
uint w  = ( ( s >> ( ( s >> 28u ) + 4u ) ) ^ s ) * 277803737u;
return ( w >> 22u ) ^ w;
}
float u01 ( uint h ) {
return float ( h >> 8u ) / 16777216.0;
}
vec4 rnd4 ( uint n ) {
uint a  = pcg ( n );
uint b  = pcg ( a + 0x9e3779b9u );
uint c  = pcg ( b + 0x7f4a7c15u );
uint d  = pcg ( c + 0x94d049bbu );
return vec4 ( u01 ( a ) , u01 ( b ) , u01 ( c ) , u01 ( d ) );
}
float hash2 ( ivec2 c , uint s ) {
return u01 ( pcg ( uint ( c . x ) + pcg ( uint ( c . y ) + pcg ( s ) ) ) );
}
float vnoise ( vec2 x , uint s ) {
ivec2 i  = ivec2 ( floor ( x ) );
vec2 f  = fract ( x );
f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
return mix ( mix ( hash2 ( i , s ) , hash2 ( i + ivec2 ( 1 , 0 ) , s ) , f . x ) , mix ( hash2 ( i + ivec2 ( 0 , 1 ) , s ) , hash2 ( i + ivec2 ( 1 , 1 ) , s ) , f . x ) , f . y );
}
float vnoise ( vec2 x ) {
return vnoise ( x , 0u );
}
float fbm ( vec2 x , int oct ) {
float a  = 0.5;
float r  = 0.0;
float n  = 0.0;
for ( int i = 0 ; i < oct ; i ++ ) {
r += a * vnoise ( x , uint ( i ) * 17u + 3u );
n += a;
a *= 0.5;
x = mat2 ( 1.6 , 1.2 , - 1.2 , 1.6 ) * x;
}
return r / n;
}
in vec2 uv ; in vec2 p ; out vec4 o ; uniform float uUnit , uOld ; float fine ( float size ) {
return smoothstep ( 0.35 , 0.9 , size / max ( uUnit , 1e-3 ) / 2.5 );
}
float threads ( vec2 q ) {
q += 0.9 * vec2 ( vnoise ( q * vec2 ( 0.03 , 0.10 ) , 3u ) , vnoise ( q * vec2 ( 0.10 , 0.03 ) , 4u ) );
return 0.5 + 0.55 * ( vnoise ( q * vec2 ( 0.14 , 1.45 ) , 5u ) - 0.5 ) + 0.85 * ( vnoise ( q * vec2 ( 1.45 , 0.14 ) , 6u ) - 0.5 );
}
float ridges ( vec2 q ) {
float r  = 0.0;
for ( int i = 0 ; i < 3 ; i ++ ) {
float a  = 0.45 + 1.15 * float ( i );
uint s  = uint ( i );
vec2 d  = vec2 ( cos ( a ) , sin ( a ) );
vec2 e  = vec2 ( dot ( q , d ) , dot ( q , vec2 ( - d . y , d . x ) ) );
e . y += 9.0 * vnoise ( e * 0.012 , 80u + s );
r += vnoise ( vec2 ( e . x * 0.034 , e . y * 0.44 ) , 84u + s ) * smoothstep ( 0.50 , 0.68 , vnoise ( q * 0.011 , 88u + s ) );
}
return r;
}
float crumbs ( vec2 q ) {
return vnoise ( q * 0.70 , 175u ) + 0.7 * vnoise ( q * vec2 ( 0.34 , 0.27 ) , 176u );
}
void main ( ) {
float e  = max ( uUnit , 0.35 );
float f  = fine ( 1.05 );
float k  = fine ( 2.2 ) * uOld;
float t  = threads ( p );
float tooth  = 0.6 * vnoise ( p * vec2 ( 0.36 , 0.27 ) , 7u ) + 0.4 * vnoise ( p * vec2 ( 0.11 , 0.09 ) , 8u );
vec2 g  = 0.075 * f * vec2 ( threads ( p + vec2 ( e , 0.0 ) ) - threads ( p - vec2 ( e , 0.0 ) ) , threads ( p + vec2 ( 0.0 , e ) ) - threads ( p - vec2 ( 0.0 , e ) ) ) / ( 2.0 * e );
bool k1_ = k > 0.0;
g = pick_( k1_ , g + ( 0.10 * k * vec2 ( ridges ( p + vec2 ( e , 0.0 ) ) - ridges ( p - vec2 ( e , 0.0 ) ) , ridges ( p + vec2 ( 0.0 , e ) ) - ridges ( p - vec2 ( 0.0 , e ) ) ) / ( 2.0 * e ) ) , g );
float dry  = 0.0;
bool k2_ = uOld > 0.0;
{
if ( k2_ ) for ( int i = 0 ; i < 2 ; i ++ ) {
uint n  = 180u + 10u * uint ( i );
float a  = i == 0 ? 1.42 : 0.16;
vec2 d  = vec2 ( cos ( a ) , sin ( a ) );
vec2 s  = vec2 ( dot ( p , d ) , dot ( p , vec2 ( - d . y , d . x ) ) + 1.6 * ( vnoise ( p * 0.03 , n ) - 0.5 ) );
float hair  = fine ( 2.0 ) * ( 0.45 * ( vnoise ( s * vec2 ( 0.045 , 0.55 ) , n + 1u ) - 0.5 ) + 0.35 * fine ( 1.0 ) * ( vnoise ( s * vec2 ( 0.085 , 1.3 ) , n + 2u ) - 0.5 ) ) + 0.20 * ( vnoise ( s * vec2 ( 0.03 , 0.18 ) , n + 3u ) - 0.5 );
dry += hair * smoothstep ( 0.50 , 0.72 , vnoise ( p * vec2 ( 0.021 , 0.027 ) , n + 4u ) + 0.22 * ( vnoise ( p * 0.10 , n + 5u ) - 0.5 ) );
}
vec2 q  = p + 1.6 * vec2 ( vnoise ( p * 0.21 , 171u ) , vnoise ( p * 0.21 , 172u ) );
float h  = crumbs ( q );
g = pick_( k2_ , g + ( 0.020 * fine ( 1.4 ) * ( 0.45 + 0.8 * vnoise ( p * 0.018 , 173u ) ) * vec2 ( crumbs ( q + vec2 ( e , 0.0 ) ) - h , crumbs ( q + vec2 ( 0.0 , e ) ) - h ) / e ) , g );
q = p + 2.5 * vec2 ( vnoise ( p * 0.11 , 197u ) , vnoise ( p * 0.11 , 198u ) );
float up  = smoothstep ( 0.70 , 0.90 , vnoise ( q * vec2 ( 0.62 , 0.80 ) , 195u ) );
float dn  = smoothstep ( 0.70 , 0.90 , vnoise ( ( q - vec2 ( 0.9 , 1.1 ) ) * vec2 ( 0.62 , 0.80 ) , 195u ) );
dry = pick_( k2_ , dry + ( fine ( 1.3 ) * ( 0.35 + 0.65 * smoothstep ( 0.35 , 0.65 , vnoise ( p * 0.021 , 196u ) ) ) * ( 0.6 * up * ( 1.0 - dn ) - 0.4 * dn * ( 1.0 - up ) ) ) , dry );
}
float c  = abs ( vnoise ( vec2 ( p . x * 0.075 + 0.9 * vnoise ( p * 0.03 , 93u ) , p . y * 0.006 ) , 91u ) - 0.5 ) / 0.075;
float run  = smoothstep ( 0.55 , 0.62 , vnoise ( vec2 ( p . x * 0.09 , p . y * 0.022 ) , 92u ) );
float crack  = 0.5 * fine ( 1.1 ) * smoothstep ( 0.55 , 0.75 , vnoise ( p * 0.007 , 77u ) ) * run * ( 1.0 - smoothstep ( 0.10 , 0.40 , c ) );
o = vec4 ( 0.5 + 2.5 * g , uOld > 0.0 ? 0.5 + 0.45 * ( dry - crack ) : crack , clamp ( 0.5 + f * ( t - 0.5 ) + ( 0.9 - 0.4 * f ) * ( tooth - 0.5 ) , 0.0 , 1.0 ) );
}
