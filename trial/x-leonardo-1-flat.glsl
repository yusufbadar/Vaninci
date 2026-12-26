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
vec3 toLinear ( vec3 c ) {
return mix ( c / 12.92 , pow ( ( c + 0.055 ) / 1.055 , vec3 ( 2.4 ) ) , step ( 0.04045 , c ) );
}
vec3 toSRGB ( vec3 c ) {
c = clamp ( c , 0.0 , 1.0 );
return mix ( c * 12.92 , 1.055 * pow ( c , vec3 ( 1.0 / 2.4 ) ) - 0.055 , step ( 0.0031308 , c ) );
}
vec3 toLab ( vec3 srgb ) {
vec3 c  = toLinear ( srgb );
vec3 l  = vec3 ( dot ( c , vec3 ( 0.4122214708 , 0.5363325363 , 0.0514459929 ) ) , dot ( c , vec3 ( 0.2119034982 , 0.6806995451 , 0.1073969566 ) ) , dot ( c , vec3 ( 0.0883024619 , 0.2817188376 , 0.6299787005 ) ) );
l = pow ( max ( l , 0.0 ) , vec3 ( 1.0 / 3.0 ) );
return vec3 ( dot ( l , vec3 ( 0.2104542553 , 0.7936177850 , - 0.0040720468 ) ) , dot ( l , vec3 ( 1.9779984951 , - 2.4285922050 , 0.4505937099 ) ) , dot ( l , vec3 ( 0.0259040371 , 0.7827717662 , - 0.8086757660 ) ) );
}
vec3 fromLab ( vec3 L ) {
vec3 l  = vec3 ( L . x + 0.3963377774 * L . y + 0.2158037573 * L . z , L . x - 0.1055613458 * L . y - 0.0638541728 * L . z , L . x - 0.0894841775 * L . y - 1.2914855480 * L . z );
l = l * l * l;
return toSRGB ( vec3 ( dot ( l , vec3 ( 4.0767416621 , - 3.3077115913 , 0.2309699292 ) ) , dot ( l , vec3 ( - 1.2684380046 , 2.6097574011 , - 0.3413193965 ) ) , dot ( l , vec3 ( - 0.0041960863 , - 0.7034186147 , 1.7076147010 ) ) ) );
}
vec3 hueShift ( vec3 L , float a , float k ) {
float c  = cos ( a );
float s  = sin ( a );
return vec3 ( L . x , k * vec2 ( c * L . y - s * L . z , s * L . y + c * L . z ) );
}

#define STRAY 13.2
in vec2 uv ; in vec2 p ; layout ( location = 0 ) out vec4 o ; layout ( location = 1 ) out vec4 o1 ; uniform vec3 uBase ; uniform float uSeed , uUnit , uBlue ; float fine ( float size ) {
return smoothstep ( 0.30 , 0.85 , size / uUnit / 2.5 );
}
vec2 stain ( vec2 c , float r , uint s ) {
vec2 q  = p - c;
float a  = atan ( q . y , q . x + 1e-4 );
float e  = r * ( 0.78 + 0.34 * vnoise ( vec2 ( cos ( a ) , sin ( a ) ) * 1.7 + 9.0 , s ) + 0.10 * vnoise ( vec2 ( cos ( a ) , sin ( a ) ) * 6.0 + 3.0 , s ) );
float d  = length ( q );
return vec2 ( smoothstep ( e + 3.5 , e - 16.0 , d ) * ( 0.62 + 0.38 * smoothstep ( 0.25 * e , e , d ) ) , exp ( - ( d - e + 1.6 ) * ( d - e + 1.6 ) / 2.89 ) * smoothstep ( 0.25 , 0.6 , vnoise ( q / 21.0 , s + 4u ) ) );
}
void main ( ) {
uint sd  = uint ( uSeed );
vec2 so  = vec2 ( float ( sd % 97u ) , float ( sd % 89u ) ) * 3.1;
vec3 c  = toLab ( uBase );
float m  = ( fbm ( p / 240.0 + so , 3 ) - 0.5 ) * 0.062 + ( fbm ( p / 35.0 + so , 3 ) - 0.5 ) * 0.026;
float flock  = vnoise ( p / 6.5 , 21u ) * 0.6 + vnoise ( p / 2.9 , 22u ) * 0.4;
float grain  = vnoise ( p / 1.25 , 23u ) * 0.6 + vnoise ( p / 0.62 , 24u ) * 0.4;
m += ( flock - 0.5 ) * 0.020 * fine ( 6.5 ) + ( grain - 0.5 ) * 0.030 * fine ( 1.6 );
float y  = p . y + ( vnoise ( p / vec2 ( 260.0 , 120.0 ) , 11u ) - 0.5 ) * 9.0;
m += 0.0040 * cos ( y / 9.0 * 2.0 * PI ) * smoothstep ( 0.25 , 0.85 , vnoise ( p / vec2 ( 110.0 , 60.0 ) , 12u ) ) * fine ( 6.0 );
float x  = p . x + ( vnoise ( vec2 ( p . y / 190.0 , 3.0 ) , 13u ) - 0.5 ) * 9.0 + 37.0;
float chain  = ( fract ( x / 101.0 ) - 0.5 ) * 101.0;
m -= 0.011 * exp ( - chain * chain / 3.0 ) * fine ( 3.0 ) + 0.006 * exp ( - chain * chain / 90.0 );
float hair  = 0.0;
for ( int k = 0 ; k < 2 ; k ++ ) {
float cell  = k == 0 ? 19.0 : 34.0;
ivec2 at  = ivec2 ( floor ( p / cell ) );
for ( int j = 0 ; j < 9 ; j ++ ) {
ivec2 g  = at + ivec2 ( j % 3 - 1 , j / 3 - 1 );
uint h  = uint ( g . x + 900 ) * 7919u + uint ( g . y + 900 ) * 104729u + uint ( k ) * 31u + sd;
vec4 r  = rnd4 ( h );
bool k1_ = r . w > 0.46;
if ( k1_ ) continue;
vec2 q  = p - ( vec2 ( g ) + r . xy ) * cell;
float a  = r . z * PI;
q = vec2 ( cos ( a ) * q . x + sin ( a ) * q . y , - sin ( a ) * q . x + cos ( a ) * q . y );
float len  = cell * ( 0.22 + 0.35 * fract ( r . w * 7.0 ) );
float bow  = ( fract ( r . w * 23.0 ) - 0.5 ) * 0.10;
q . y += bow * q . x * q . x / len * 4.0;
float w  = 0.22 + 0.2 * fract ( r . w * 41.0 );
float d  = max ( abs ( q . y ) - w , 0.0 );
hair += smoothstep ( max ( uUnit * 0.7 , 0.35 ) , 0.0 , d ) * smoothstep ( len , len * 0.7 , abs ( q . x ) ) * ( fract ( r . w * 13.0 ) < 0.66 ? - 1.0 : 0.6 );
}
}
m += clamp ( hair , - 1.4 , 1.0 ) * 0.024 * fine ( 0.9 );
{
ivec2 at  = ivec2 ( floor ( p / 23.0 ) );
vec4 r  = rnd4 ( uint ( at . x + 50 ) * 3571u + uint ( at . y + 50 ) * 65537u + sd );
bool k2_ = r . z < 0.10;
{
float d  = length ( ( p - ( vec2 ( at ) + 0.15 + 0.7 * r . xy ) * 23.0 ) * vec2 ( 1.0 , 0.8 + r . w ) );
float rr  = 0.35 + 1.0 * r . w * r . w;
m = pick_( k2_ , m - ( 0.26 * smoothstep ( rr + max ( uUnit * 0.6 , 0.3 ) , rr - 0.25 , d ) * min ( 1.0 , rr * 1.6 / max ( uUnit , 0.6 ) ) ) , m );
}
}
c . x += m * mix ( 1.0 , 0.45 , uBlue );
float fox  = 0.0;
{
ivec2 at  = ivec2 ( floor ( p / 58.0 ) );
for ( int j = 0 ; j < 9 ; j ++ ) {
ivec2 g  = at + ivec2 ( j % 3 - 1 , j / 3 - 1 );
vec4 r  = rnd4 ( uint ( g . x + 40 ) * 6151u + uint ( g . y + 40 ) * 24593u + sd * 3u );
bool k3_ = r . z > 0.03 + 0.28 * smoothstep ( 0.52 , 0.8 , vnoise ( vec2 ( g ) / 3.3 + so , 41u ) );
if ( k3_ ) continue;
float rr  = 1.3 + 4.6 * r . w * r . w;
fox = max ( fox , exp ( - pow ( length ( p - ( vec2 ( g ) + r . xy ) * 58.0 ) / rr , 2.0 ) ) * ( 0.5 + 0.5 * fract ( r . w * 9.0 ) ) );
}
}
c += fox * mix ( vec3 ( - 0.075 , 0.012 , 0.030 ) , vec3 ( - 0.055 , 0.030 , 0.045 ) , uBlue );
vec3 rust  = vec3 ( 0.0 );
for ( int j = 0 ; j < 9 ; j ++ ) {
vec4 a  = rnd4 ( sd * 37u + uint ( j ) * 101u + 11u );
vec4 b  = rnd4 ( sd * 53u + uint ( j ) * 211u + 17u );
bool k4_ = j > 4 && ( a . w < 0.45 || uBlue > 0.5 );
if ( k4_ ) continue;
vec2 at  = vec2 ( 1000.0 * a . x , 800.0 * a . y );
bool k5_ = b . x < 0.82;
{
bool k6_ = k5_ && ( b . y < 0.5 );
at . y = pick_( k6_ , b . z < 0.5 ? 100.0 * a . y : 800.0 - 120.0 * a . y , at . y );
bool k7_ = k5_ && ! k6_;
at . x = pick_( k7_ , b . z < 0.5 ? 120.0 * a . x : 1000.0 - 120.0 * a . x , at . x );
}
float R  = mix ( 9.0 , 19.0 , b . w ) * mix ( 1.0 , 0.24 , uBlue );
float turn  = 6.28 * b . z;
vec2 q  = p - at;
q = vec2 ( cos ( turn ) * q . x + sin ( turn ) * q . y , - sin ( turn ) * q . x + cos ( turn ) * q . y ) * vec2 ( 0.72 , 1.12 );
float d  = length ( q ) / R;
bool k8_ = d > 3.6;
if ( k8_ ) continue;
float n  = fbm ( q / ( R * 0.62 ) + 31.0 * a . xy , 4 );
float spot  = smoothstep ( 0.50 , 0.78 , exp ( - d * d * 0.75 ) * 0.78 + ( n - 0.5 ) * 1.15 );
float halo  = exp ( - d * d * 0.42 ) * ( 0.6 + 0.8 * n );
float deep  = mix ( 0.55 , 1.0 , a . w );
rust = max ( rust , vec3 ( spot * deep , halo * deep * mix ( 1.0 , 0.35 , uBlue ) , 0.0 ) );
}
c += rust . x * mix ( vec3 ( - 0.135 , 0.030 , 0.050 ) , vec3 ( - 0.08 , 0.045 , 0.060 ) , uBlue ) + rust . y * mix ( vec3 ( - 0.026 , 0.009 , 0.019 ) , vec3 ( - 0.015 , 0.012 , 0.018 ) , uBlue );
vec4 r  = rnd4 ( sd * 13u + 5u );
vec4 r2  = rnd4 ( sd * 29u + 1u );
vec2 s0  = stain ( vec2 ( r . x < 0.5 ? 60.0 + 180.0 * r . y : 770.0 + 170.0 * r . y , 90.0 + 620.0 * r . z ) , 42.0 + 46.0 * r . w , sd + 1u );
vec2 s1  = stain ( vec2 ( 130.0 + 760.0 * r2 . x , r2 . y < 0.5 ? 40.0 : 772.0 ) , 34.0 + 30.0 * r2 . z , sd + 7u );
float st  = s0 . x * 0.55 + s1 . x * 0.42;
float ring  = s0 . y * 0.6 + s1 . y * 0.45;
c += ( st * vec3 ( - 0.042 , 0.006 , 0.020 ) + ring * vec3 ( - 0.038 , 0.006 , 0.014 ) ) * mix ( 1.0 , 0.35 , uBlue );
vec4 fold  = rnd4 ( sd * 41u + 3u );
vec2 pf  = fold . x < 0.28 ? p . yx + vec2 ( 100.0 , 0.0 ) : p;
float fx  = pf . x - 500.0 - 170.0 * ( fold . y - 0.5 ) - ( vnoise ( vec2 ( pf . y / 140.0 , 1.0 ) , 51u ) - 0.5 ) * 5.0;
float has  = step ( fold . z , 0.72 );
float band  = exp ( - fx * fx / 900.0 ) * ( 0.45 + 0.55 * vnoise ( p / vec2 ( 22.0 , 60.0 ) , 52u ) );
band *= ( 1.0 - uBlue ) * has;
c . x -= 0.016 * band;
c . z += 0.003 * band;
c . x += ( 1.0 - uBlue ) * has * ( 0.020 * exp ( - pow ( ( fx + 1.6 ) / 1.3 , 2.0 ) ) - 0.045 * exp ( - pow ( ( fx - 0.4 ) / 0.9 , 2.0 ) ) * ( 0.5 + 0.5 * vnoise ( vec2 ( pf . y / 9.0 , 2.0 ) , 53u ) ) ) * mix ( 0.35 , 1.0 , fine ( 1.6 ) );
vec2 e2  = min ( p , BOARD - p );
float e  = min ( e2 . x , e2 . y );
float corner  = length ( max ( vec2 ( 70.0 ) - e2 , 0.0 ) ) / 99.0;
float worn  = smoothstep ( 26.0 , 0.0 , e + ( vnoise ( p / 24.0 , 61u ) - 0.5 ) * 18.0 );
c += worn * vec3 ( - 0.030 , 0.002 , 0.009 ) + corner * corner * vec3 ( - 0.045 , 0.004 , 0.012 ) * ( 0.6 + 0.8 * vnoise ( p / 30.0 , 62u ) ) + smoothstep ( 150.0 , 0.0 , e ) * vec3 ( - 0.014 , 0.001 , 0.005 );
bool k9_ = uBlue > 0.5;
{
vec2 w  = vec2 ( p . x * 0.976 + p . y * 0.218 , p . y * 0.976 - p . x * 0.218 );
w . x += 9.0 * ( vnoise ( w / vec2 ( 160.0 , 300.0 ) , 73u ) - 0.5 );
float g  = vnoise ( p / 2.6 , 71u ) * 0.55 + vnoise ( p / 1.1 , 72u ) * 0.45;
float sw  = vnoise ( vec2 ( w . x / 34.0 , w . y / 620.0 ) + so , 74u ) * 0.55 + vnoise ( vec2 ( w . x / 9.0 , w . y / 410.0 ) + so , 75u ) * 0.30 + vnoise ( vec2 ( w . x / 2.6 , w . y / 230.0 ) + so , 76u ) * 0.15 * fine ( 2.6 );
c . x = pick_( k9_ , c . x + ( ( g - 0.5 ) * 0.036 * fine ( 2.0 ) + ( sw - 0.5 ) * 0.044 + ( fbm ( p / 260.0 + so , 3 ) - 0.5 ) * 0.030 ) , c . x );
c . yz = pick_( k9_ , c . yz * ( 0.90 + 0.20 * g ) , c . yz );
}
float tooth  = clamp ( 0.5 + ( vnoise ( p / 1.5 , 81u ) - 0.5 ) * 0.75 + ( vnoise ( p / 0.7 , 82u ) - 0.5 ) * 0.45 + ( vnoise ( p / 3.4 , 83u ) - 0.5 ) * 0.35 , 0.0 , 1.0 );
o = vec4 ( sqrt ( toLinear ( fromLab ( c ) ) ) , mix ( 0.5 , tooth , fine ( 1.3 ) ) );
vec2 stray  = ( vec2 ( vnoise ( p / 52.0 , 31u ) , vnoise ( p / 52.0 , 32u ) ) - 0.5 ) * 11.0 + ( vec2 ( vnoise ( p / 7.0 , 33u ) , vnoise ( p / 7.0 , 34u ) ) - 0.5 ) * 2.2;
o1 = vec4 ( stray / STRAY + 0.5 , fbm ( p / 74.0 + 3.0 , 3 ) , mix ( 0.5 , vnoise ( p / 3.1 , 35u ) * 0.5 + vnoise ( p / 1.4 , 36u ) * 0.5 , fine ( 2.0 ) ) );
}
