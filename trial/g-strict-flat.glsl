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
vec2 dbl ( vec2 d ) {
return vec2 ( d . x * d . x - d . y * d . y , 2.0 * d . x * d . y );
}
vec2 half_ ( vec2 q ) {
bool live_ = true;
vec2 back_ = vec2(0);
float m  = length ( q );
bool k1_ = m < 1e-5;
back_ = pick_( k1_ && live_ , vec2 ( 1.0 , 0.0 ) , back_ );
live_ = live_ && ! ( k1_ && live_ );
q /= m;
back_ = pick_( live_ , pick_( q . x < - 0.9995 , vec2 ( 0.0 , 1.0 ) , normalize ( vec2 ( 1.0 + q . x , q . y ) ) ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
vec2 rot ( vec2 d , float a ) {
float c  = cos ( a );
float s  = sin ( a );
return vec2 ( c * d . x - s * d . y , s * d . x + c * d . y );
}
uniform float uTime , uNight , uHorizon , uSeed , uImagination ; uniform vec3 uKey ; uniform vec4 uLights [ 12 ] ; uniform int uLightCount ; uniform sampler2D uAlbedo , uFlow , uForm , uGuide , uIds ; uniform vec2 uSize ; uniform float uJitter , uLod , uZoom ; uniform int uPass , uRow ; uniform ivec2 uGrid ; uniform uint uStride , uSalt ; uniform int uPicked ; uniform sampler2D uPick ; uint cellOf ( int i ) {
bool live_ = true;
uint back_ = uint(0);
bool k1_ = uPicked < 0;
back_ = pick_( k1_ && live_ , ( uint ( i ) * uStride + uSalt ) % uint ( uGrid . x * uGrid . y ) , back_ );
live_ = live_ && ! ( k1_ && live_ );
ivec2 b  = ivec2 ( texelFetch ( uPick , ivec2 ( i % 256 , i / 256 ) , 0 ) . rg * 255.0 + 0.5 );
back_ = pick_( live_ , uint ( b . x + b . y * 256 ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
layout ( location = 0 ) out vec4 oAll ; vec4 o0 , o1 , o2 , o3 ; struct Field { vec2 p , cell , dir ; vec3 lab , n ; float conf , h , bulge , detail , glow , air ; int mat ; } ; struct Stroke { vec2 p ; float len , wid , turn , bend , follow ; vec3 lab , lab2 ; float dry , soft , height , foot , wet ; bool clip ; } ; vec2 flowAt ( vec2 q ) {
return half_ ( textureLod ( uFlow , q / BOARD , 0.0 ) . xy );
}
vec4 idAt ( vec2 q ) {
return texelFetch ( uIds , ivec2 ( clamp ( q , vec2 ( 0.0 ) , BOARD - 1.0 ) ) , 0 );
}
float lit ( vec3 n ) {
return dot ( n , uKey ) - uKey . z;
}
float pick ( ivec2 range , float r ) {
return float ( range . x ) + floor ( r * float ( range . y ) * 0.999 );
}
float comb ( vec2 p , float across , float along , uint s ) {
float v  = vnoise ( p / across , s );
float n  = 1.0;
vec2 d0  = flowAt ( p );
for ( int side = 0 ; side < 2 ; side ++ ) {
vec2 q  = p;
vec2 d  = side == 0 ? d0 : - d0;
for ( int i = 0 ; i < 4 ; i ++ ) {
q += d * along;
vec2 e  = flowAt ( q );
d = dot ( e , d ) < 0.0 ? - e : e;
float w  = 1.0 - 0.18 * float ( i );
v += w * vnoise ( q / across , s );
n += w;
}
}
return clamp ( ( v / n - 0.5 ) * 4.6 , - 1.0 , 1.0 );
}
vec4 brushful ( vec2 p , vec2 size , vec2 loose , uint s ) {
vec2 q  = floor ( p / size + 0.9 * vec2 ( vnoise ( p / 37.0 , s + 1u ) , vnoise ( p / 37.0 , s + 2u ) ) + 0.4 * ( loose - 0.5 ) ) + 64.0;
return rnd4 ( uint ( q . x ) * 1973u + uint ( q . y ) * 9277u + s * 101u );
}
float part ( vec2 q ) {
vec4 id  = idAt ( q );
return id . r * 255.0 < 3.5 ? 0.0 : id . g;
}
vec2 inward ( vec2 q , float r ) {
float me  = part ( q );
vec2 v  = vec2 ( 0.0 );
for ( int i = 0 ; i < 8 ; i ++ ) {
float a  = 0.785398 * float ( i );
vec2 d  = vec2 ( cos ( a ) , sin ( a ) );
bool k1_ = abs ( part ( q + d * r ) - me ) > 0.002;
v = pick_( k1_ , v - ( d ) , v );
}
return pick_( dot ( v , v ) < 0.01 , q , q + normalize ( v ) * r );
}
float trace ( Stroke s , vec2 dir , float over , float reach , out vec2 end [ 2 ] ) {
float h  = 0.5 * s . len;
float ds  = h / 4.0;
float total  = 0.0;
float me  = pick_( over < 0.0 , 0.0 , part ( s . p ) );
for ( int k = 0 ; k < 2 ; k ++ ) {
float way  = k == 0 ? 1.0 : - 1.0;
float r  = 0.0;
vec2 q  = s . p;
vec2 e  = dir * way;
for ( int i = 0 ; i < 4 ; i ++ ) {
float bent  = way * s . bend * ( float ( i ) + 0.5 ) * 0.125;
vec2 d  = rot ( e , bent );
vec2 n  = rot ( flowAt ( q + d * ds * 0.5 ) , s . turn );
e = normalize ( mix ( e , dot ( n , e ) < 0.0 ? - n : n , s . follow ) + 1e-5 );
d = rot ( e , bent );
bool k1_ = or_( over < 0.0 , abs ( part ( q + d * ds ) - me ) < 0.002 );
{
q = pick_( k1_ , q + ( d * ds ) , q );
r = pick_( k1_ , r + ( ds ) , r );
if ( k1_ ) continue;
}
for ( float w = ds * 0.5 ; w > 0.4 ; w *= 0.5 ) {
bool k2_ = abs ( part ( q + d * w ) - me ) < 0.002;
{
q = pick_( k2_ , q + ( d * w ) , q );
r = pick_( k2_ , r + ( w ) , r );
}
}
break;
}
float room  = h - r;
bool k3_ = reach > 0.0;
{
bool k4_ = k3_ && ( room > 0.01 );
room = pick_( k4_ , over , room );
bool k5_ = k3_ && ! k4_;
if ( k5_ ) for ( int i = 1 ; i <= 5 ; i ++ ) {
bool k6_ = abs ( part ( q + e * reach * float ( i ) / 5.0 ) - me ) > 0.002;
{
float w  = reach * ( float ( i ) - 1.0 ) / 5.0;
if ( k6_ ) for ( float t = reach / 10.0 ; t > 0.5 ; t *= 0.5 ) {
bool k7_ = abs ( part ( q + e * ( w + t ) ) - me ) < 0.002;
w = pick_( k7_ , w + ( t ) , w );
}
float g  = 1.0 - smoothstep ( 0.6 , 1.0 , w / reach );
q = pick_( k6_ , q + ( e * w * g ) , q );
r = pick_( k6_ , r + ( w * g ) , r );
room = pick_( k6_ , over * g , room );
if ( k6_ ) break;
}
}
}
bool k8_ = over > 0.0;
{
float more  = min ( over , room );
q = pick_( k8_ , q + ( rot ( e , way * s . bend * 0.44 ) * more ) , q );
r = pick_( k8_ , r + ( more ) , r );
}
end [ k ] = q - s . p;
total += r;
}
return total;
}
const bool ARLES = false ; uniform float uSkyline ; struct Eddy { vec2 a , b , c ; float R , pitch ; } ; float skyTall ( ) {
return clamp ( uSkyline , 170.0 , 640.0 );
}
vec2 whirl ( vec2 p , Eddy e ) {
vec2 a  = normalize ( p - e . a + 1e-3 );
vec2 b  = normalize ( p - e . b + 1e-3 );
vec2 z  = vec2 ( a . x * b . x - a . y * b . y , a . x * b . y + a . y * b . x );
float t  = PI + 2.0 * e . pitch;
float r  = length ( p - e . c ) / e . R;
return exp ( - r * r * r * r ) * vec2 ( z . x * cos ( t ) - z . y * sin ( t ) , z . x * sin ( t ) + z . y * cos ( t ) );
}
Eddy eddyAt ( vec2 c , float turn , float hooks , float R , float pitch ) {
vec2 h  = hooks * vec2 ( cos ( turn ) , sin ( turn ) );
return Eddy ( c - h , c + h , c , R , pitch );
}
vec2 weather ( ) {
vec4 r  = rnd4 ( uint ( uSeed ) * 7u + 77u );
return vec2 ( r . x < 0.5 ? - 1.0 : 1.0 , uNight > 0.5 || r . y < 0.44 ? 0.0 : r . y < 0.74 ? 1.0 : 2.0 );
}
void skyEddies ( vec2 w , out Eddy a , out Eddy b ) {
vec4 r  = rnd4 ( uint ( uSeed ) * 7u + 5u );
float H  = skyTall (  );
float k  = clamp ( H / 520.0 , 0.42 , 1.05 );
vec2 c  = vec2 ( mix ( 340.0 , 660.0 , r . x ) , H * mix ( 0.37 , 0.55 , r . y ) );
for ( int j = 0 ; j < uLightCount ; j ++ ) {
bool k1_ = uLights [ j ] . w < 1.5;
{
float d  = c . x - uLights [ j ] . x;
float need  = 330.0;
bool k2_ = k1_ && ( abs ( d ) < need );
c . x = pick_( k2_ , uLights [ j ] . x + ( uLights [ j ] . x < 500.0 ? need : - need ) , c . x );
}
}
float turn  = mix ( 0.2 , 0.9 , r . z );
float side  = c . x < 500.0 ? 1.0 : - 1.0;
bool k3_ = w . x < 0.0;
turn = pick_( k3_ , PI - turn , turn );
bool bank  = w . y > 0.5;
a = eddyAt ( c , turn , ( bank ? 25.0 : 40.0 ) * k , ( bank ? 122.0 : 190.0 ) * k , 0.33 * w . x );
b = eddyAt ( c + ( bank ? vec2 ( side * mix ( 235.0 , 330.0 , r . w ) , H * mix ( - 0.10 , 0.12 , r . z ) ) : k * vec2 ( side * mix ( 196.0 , 250.0 , r . z ) , mix ( - 60.0 , 104.0 , r . w ) ) ) , bank ? turn + 0.3 : mix ( - 0.6 , 0.6 , r . w ) , ( bank ? 17.0 : 15.0 ) * k , ( bank ? mix ( 74.0 , 104.0 , r . x ) : mix ( 96.0 , 124.0 , r . x ) ) * k , ( bank ? 0.33 : 0.20 ) * w . x );
}
vec2 stream ( float x , vec2 k , Eddy e ) {
bool live_ = true;
vec2 back_ = vec2(0);
vec4 r  = rnd4 ( uint ( uSeed ) * 7u + 31u );
float H  = skyTall (  );
float d  = x - e . c . x;
bool k1_ = k . y > 1.5;
{
float w  = mix ( 0.0085 , 0.0120 , r . x );
float a  = 0.045 * H;
float tilt  = k . x * mix ( 0.08 , 0.17 , r . z );
back_ = pick_( k1_ && live_ , vec2 ( e . c . y + tilt * d + a * sin ( d * w + r . y * 6.0 ) , tilt + a * w * cos ( d * w + r . y * 6.0 ) ) , back_ );
live_ = live_ && ! ( k1_ && live_ );
}
bool k2_ = k . y > 0.5;
{
float w  = mix ( 0.0165 , 0.0215 , r . x );
float q  = 0.0062;
float u  = d * w + 0.95 * sin ( d * q + r . y * 6.0 );
float du  = w + 0.95 * q * cos ( d * q + r . y * 6.0 );
float g  = 0.0048;
float a  = H * ( 0.080 + 0.035 * sin ( d * g + r . z * 6.0 ) );
float da  = H * 0.035 * g * cos ( d * g + r . z * 6.0 );
back_ = pick_( k2_ && live_ , vec2 ( e . c . y + a * ( 0.35 - cos ( u ) ) , da * ( 0.35 - cos ( u ) ) + a * du * sin ( u ) ) , back_ );
live_ = live_ && ! ( k2_ && live_ );
}
float A  = 0.19 * H;
float w  = mix ( 0.0056 , 0.0070 , r . x );
float u  = d * w * k . x;
back_ = pick_( live_ , vec2 ( e . c . y + A * ( 0.35 - cos ( u ) ) + 0.05 * H * sin ( u * 2.1 + r . y * 6.0 ) , k . x * ( A * w * sin ( u ) + 0.105 * H * w * cos ( u * 2.1 + r . y * 6.0 ) ) ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
const float LEN [ 16 ] = float [ 16 ] ( 42.0 , 50.0 , 48.0 , 32.0 , 42.0 , 20.0 , 30.0 , 21.0 , 32.0 , 40.0 , 54.0 , 26.0 , 48.0 , 28.0 , 40.0 , 26.0 ) ; const float WID [ 16 ] = float [ 16 ] ( 8.8 , 7.4 , 9.2 , 8.4 , 6.4 , 7.6 , 6.8 , 7.0 , 6.6 , 10.0 , 7.6 , 11.0 , 8.4 , 7.0 , 8.4 , 6.8 ) ; const float SPREAD [ 16 ] = float [ 16 ] ( 0.27 , 0.10 , 0.20 , 0.06 , 0.09 , 0.24 , 0.24 , 0.42 , 0.15 , 0.10 , 0.12 , 0.20 , 0.12 , 0.16 , 0.15 , 0.20 ) ; const float STEP [ 16 ] = float [ 16 ] ( 0.070 , 0.120 , 0.050 , 0.075 , 0.110 , 0.105 , 0.088 , 0.125 , 0.085 , 0.030 , 0.052 , 0.050 , 0.085 , 0.056 , 0.090 , 0.060 ) ; const float HUE [ 16 ] = float [ 16 ] ( 0.16 , 0.12 , 0.10 , 0.16 , 0.30 , 0.28 , 0.30 , 0.24 , 0.16 , 0.14 , 0.16 , 0.20 , 0.16 , 0.12 , 0.10 , 0.10 ) ; const float BEND [ 16 ] = float [ 16 ] ( 0.10 , 0.00 , 0.14 , 0.00 , 0.06 , 0.42 , 0.42 , 0.55 , 0.40 , 0.14 , 0.12 , 0.34 , 0.26 , 0.22 , 0.20 , 0.20 ) ; const float TALL [ 16 ] = float [ 16 ] ( 0.80 , 0.85 , 1.30 , 1.50 , 0.95 , 1.00 , 1.20 , 0.75 , 0.75 , 0.85 , 0.60 , 0.42 , 0.70 , 0.75 , 0.95 , 0.50 ) ; uniform vec3 uTube [ 6 ] ; uniform vec4 uGlow [ 64 ] ; uniform vec3 uGlowLab [ 64 ] ; uniform int uGlows ; vec3 opposite ( vec3 c ) {
return c . z > 0.02 ? vec3 ( c . x - 0.10 , 0.028 , - 0.075 ) : vec3 ( c . x + 0.05 , mix ( vec2 ( 0.075 , 0.095 ) , vec2 ( 0.040 , 0.075 ) , uNight ) );
}
vec3 tone ( vec3 c , float v , float hue ) {
float up  = clamp ( v * 5.0 , 0.0 , 1.0 );
float dn  = clamp ( - v * 5.0 , 0.0 , 1.0 );
float leaf  = smoothstep ( - 0.025 , - 0.055 , c . y ) * smoothstep ( - 0.01 , 0.03 , c . z );
float warm  = smoothstep ( 0.015 , 0.06 , c . z ) * ( 1.0 - leaf );
float rich  = max ( 1.0 , length ( c . yz ) / 0.074 );
vec2 q  = rot ( c . yz , hue );
q += up * vec2 ( - 0.005 , 0.020 );
q = mix ( q , vec2 ( - 0.050 , 0.060 ) * rich , 0.55 * leaf * up );
q = mix ( q , mix ( q * 0.96 + vec2 ( 0.010 , - 0.026 ) , q * 0.90 + vec2 ( 0.006 , 0.000 ) , warm ) , dn );
return vec3 ( clamp ( c . x + v , 0.16 , 0.955 ) , q );
}
vec3 arlesAir ( vec3 c , vec3 gold , float v , float lamp , float r , float q ) {
bool live_ = true;
vec3 back_ = vec3(0);
bool k1_ = uNight > 0.5;
back_ = pick_( k1_ && live_ , tone ( mix ( c , vec3 ( c . x + 0.12 , - 0.062 , - 0.004 ) , smoothstep ( 0.08 , 0.9 , lamp ) ) , v * 0.085 , ( q - 0.5 ) * 0.35 ) , back_ );
live_ = live_ && ! ( k1_ && live_ );
bool k2_ = r < lamp * 1.35 - 0.22;
back_ = pick_( k2_ && live_ , pick_( q < 0.24 , vec3 ( gold . x - 0.13 + 0.03 * v , 0.060 , 0.120 ) , pick_( q > 0.84 , vec3 ( gold . x - 0.02 , - 0.040 , 0.095 ) , tone ( gold , v * 0.070 , ( q - 0.5 ) * 0.4 ) ) ) , back_ );
live_ = live_ && ! ( k2_ && live_ );
bool k3_ = r < lamp * 1.9 - 0.16;
back_ = pick_( k3_ && live_ , vec3 ( mix ( c . x , gold . x , 0.45 ) + 0.04 * v , - 0.050 , 0.040 ) , back_ );
live_ = live_ && ! ( k3_ && live_ );
bool k4_ = q > 0.985;
back_ = pick_( k4_ && live_ , vec3 ( c . x + 0.16 , 0.0 , 0.045 ) , back_ );
live_ = live_ && ! ( k4_ && live_ );
back_ = pick_( live_ , tone ( mix ( c , vec3 ( c . x + 0.03 , - 0.045 , - 0.025 ) , lamp * 0.8 ) , v * 0.034 , ( q - 0.5 ) * 0.35 ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
vec3 airTone ( vec3 c , float v , float light , float roll , float r ) {
float night  = uNight;
float t  = 0.80 * v + 0.42 * ( light - 0.30 );
vec3 a  = t < 0.0 ? mix ( c , uTube [ 0 ] , min ( - t * 1.15 , 1.0 ) ) : mix ( c , uTube [ 1 ] , min ( t * 0.95 , 1.0 ) );
float day  = ( 1.0 - night ) * smoothstep ( 0.10 , 0.55 , 0.55 * light + 0.55 * roll );
a = mix ( a , pick_( v > - 0.15 , mix ( uTube [ 1 ] , uTube [ 2 ] , smoothstep ( - 0.15 , 0.35 , v ) ) , uTube [ 3 ] ) , day );
bool k1_ = r < 0.14 * light;
a = pick_( k1_ , mix ( uTube [ 4 ] , a , 0.25 ) , a );
bool k2_ = ! k1_;
bool k3_ = k2_ && ( r > 0.985 );
a = pick_( k3_ , uTube [ 5 ] , a );
return a;
}
vec2 wind ( vec2 p ) {
vec2 day  = weather (  );
Eddy e [ 2 ];
skyEddies ( day , e [ 0 ] , e [ 1 ] );
vec2 s  = stream ( p . x , day , e [ 0 ] );
vec2 w  = vec2 ( 0.30 , 0.0 ) + 0.9 * exp ( - pow ( ( p . y - s . x ) / skyTall (  ) / 0.2 , 2.0 ) ) * normalize ( vec2 ( 1.0 , s . y ) );
bool k1_ = day . y < 1.5;
if ( k1_ ) for ( int i = 0 ; i < 2 ; i ++ ) {
vec2 q  = p - e [ i ] . c;
float m  = length ( q ) + 1e-3;
w += 1.6 * day . x * exp ( - pow ( m / e [ i ] . R , 4.0 ) ) * vec2 ( - q . y , q . x ) / m;
}
for ( int i = 0 ; i < uLightCount ; i ++ ) {
vec2 q  = p - uLights [ i ] . xy;
float m  = length ( q ) + 1e-3;
w += 2.0 * exp ( - pow ( m / ( uLights [ i ] . z * 3.0 + 26.0 ) , 4.0 ) ) * vec2 ( q . y , - q . x ) / m;
}
return w / max ( length ( w ) , 1.0 );
}
float missing ( Field f , inout Stroke s ) {
bool live_ = true;
float back_ = float(0);
bool k1_ = f . detail < 0.58;
back_ = pick_( k1_ , 0.0 , back_ );
live_ = live_ && ! ( k1_ );
bool k2_ = live_;
vec2 q  = clamp ( f . p , vec2 ( 0.0 ) , BOARD ) / BOARD;
vec2 e  = 2.4 / BOARD;
vec3 wide  = toLab ( textureLod ( uAlbedo , q , 2.3 ) . rgb );
vec3 g  = toLab ( textureLod ( uAlbedo , q + vec2 ( e . x , 0.0 ) , 0.0 ) . rgb ) - toLab ( textureLod ( uAlbedo , q - vec2 ( e . x , 0.0 ) , 0.0 ) . rgb );
vec3 h  = toLab ( textureLod ( uAlbedo , q + vec2 ( 0.0 , e . y ) , 0.0 ) . rgb ) - toLab ( textureLod ( uAlbedo , q - vec2 ( 0.0 , e . y ) , 0.0 ) . rgb );
float a  = dot ( g , g );
float b  = dot ( h , h );
float c  = dot ( g , h );
bool k3_ = k2_ && ( a + b > 0.0012 );
{
vec2 d  = half_ ( vec2 ( b - a , - 2.0 * c ) + 1e-6 );
s . turn = pick_( k3_ , atan ( d . y , d . x ) - atan ( f . dir . y , f . dir . x ) , s . turn );
s . follow = pick_( k3_ , 0.35 , s . follow );
}
bool k4_ = k2_ && ! k3_;
s . turn = pick_( k4_ , 0.0 , s . turn );
back_ = pick_( k2_ , smoothstep ( 0.035 , 0.11 , length ( ( f . lab - wide ) * vec3 ( 1.0 , 1.5 , 1.5 ) ) ) * smoothstep ( 0.58 , 0.66 , f . detail ) , back_ );
live_ = live_ && ! ( k2_ );
bool k5_ = k2_ && live_;
return back_;
}
vec4 tuft ( vec2 p , bool corn , out float bow ) {
float N  = corn ? 9.0 : 7.5;
float y0  = uHorizon + 4.0;
float deep  = max ( 800.0 - y0 , 1.0 );
float at  = floor ( sqrt ( max ( p . y - y0 , 0.0 ) / deep ) * N );
uint z  = uint ( abs ( uSeed ) ) * 13u;
bow = 0.0;
for ( int j = 2 ; j >= - 1 ; j -- ) {
float n  = at + float ( j );
bool k1_ = n < 1.0;
if ( k1_ ) continue;
float high  = ( 2.0 * n + 1.0 ) / ( N * N ) * deep;
float foot  = y0 + ( n + 1.0 ) * ( n + 1.0 ) / ( N * N ) * deep;
float pitch  = 0.64 * high;
for ( int i = - 2 ; i <= 2 ; i ++ ) {
float k  = floor ( p . x / pitch + 0.37 * n ) + float ( i );
vec4 r  = rnd4 ( uint ( k + 60.0 ) * 2311u + uint ( n ) * 7919u + z );
bool k2_ = r . w < ( corn ? 0.22 : 0.12 );
if ( k2_ ) continue;
float side  = vnoise ( vec2 ( k * 0.19 + n * 5.7 , n * 1.3 ) , 71u ) < 0.5 ? 1.0 : - 1.0;
float R  = high * ( corn ? 1.05 : 0.95 ) * ( 0.72 + 0.62 * r . z );
vec2 d  = ( p - vec2 ( ( k + 0.5 - 0.37 * n + 0.8 * ( r . x - 0.5 ) ) * pitch + side * 0.5 * R , foot + 0.20 * high * ( r . y - 0.5 ) ) ) * vec2 ( 1.0 , 0.80 );
float far  = length ( d ) + 1e-3;
float turn  = atan ( - d . y , - side * d . x );
bool k3_ = far > R || far < 0.14 * R || turn < - 0.05 || turn > 1.55 + 0.7 * ( r . y - 0.5 );
if ( k3_ ) continue;
bow = side / far;
return vec4 ( normalize ( side * vec2 ( - d . y , d . x ) * vec2 ( 1.0 , 1.25 ) ) , smoothstep ( 0.35 , 0.95 , far / R ) , r . y );
}
}
return vec4 ( 0.0 , 0.0 , 0.0 , - 1.0 );
}
vec4 puff ( vec2 p ) {
const vec2 C  = vec2 ( 47.0 , 33.0 );
vec2 at  = floor ( p / C );
vec2 way  = vec2 ( 1.0 , 0.0 );
float best  = 9.0;
float far  = 20.0;
float low  = 0.0;
for ( int j = - 1 ; j <= 1 ; j ++ ) {
for ( int i = - 1 ; i <= 1 ; i ++ ) {
vec2 k  = at + vec2 ( i , j );
vec4 r  = rnd4 ( uint ( k . x + 40.0 ) * 3571u + uint ( k . y + 40.0 ) * 8821u + uint ( abs ( uSeed ) ) * 7u );
vec2 d  = ( p - ( k + 0.5 + 0.6 * ( r . xy - 0.5 ) ) * C ) * vec2 ( 1.0 , 1.2 );
float m  = length ( d ) + 1e-3;
float q  = m / mix ( 19.0 , 32.0 , r . z );
float s  = r . w < 0.5 ? - 1.0 : 1.0;
bool k1_ = q < best;
{
best = pick_( k1_ , q , best );
far = pick_( k1_ , m * s , far );
way = pick_( k1_ , normalize ( vec2 ( - d . y , d . x ) * s * vec2 ( 1.0 , 0.83 ) ) , way );
low = pick_( k1_ , d . y / m , low );
}
}
}
return vec4 ( way , far , low );
}
vec3 leafGreen ( vec3 c , float w , float warm , float hue , float own ) {
vec2 q  = mix ( vec2 ( - 0.034 , 0.020 ) , vec2 ( - 0.042 , 0.054 ) , smoothstep ( - 0.18 , - 0.02 , w ) );
q = mix ( q , mix ( vec2 ( - 0.028 , 0.066 ) , vec2 ( - 0.036 , 0.100 ) , warm ) , smoothstep ( 0.0 , 0.14 , w ) );
return vec3 ( c . x , mix ( c . yz , rot ( q , 0.5 * hue ) , own ) );
}
void hand ( inout Stroke s , Field f , vec4 r0 , vec4 r1 ) {
bool live_ = true;
int m  = f . mat;
bool air  = m <= 3;
bool land  = m == 5 || m == 6;
bool body  = m >= 11 && m <= 13;
bool plaster  = ARLES && m == 0;
bool bare  = m == 5 || m == 10 && f . detail < 0.45;
bool k1_ = m == 14;
f . detail = pick_( k1_ , 0.2 , f . detail );
bool k2_ = uPass == 2;
r0 . z = pick_( k2_ , r0 . z * ( 0.35 ) , r0 . z );
bool leaves  = m == 7 && f . detail > 0.4 && f . detail < 0.72;
bool clump  = leaves && f . bulge > 0.62;
bool fir  = leaves && abs ( f . bulge - 0.5 ) < 0.03;
bool cypress  = m == 7 && f . detail < 0.24;
bool crown  = clump || fir || cypress;
bool tiny  = uPass == 3 && ! crown;
float sunny  = crown ? dot ( f . n . xy , vec2 ( - 0.42 , - 0.91 ) ) : 0.0;
float care  = pick_( tiny , missing ( f , s ) , 0.0 );
bool k3_ = tiny && care < 0.04 + 0.7 * r1 . w || uPass == 2 && r0 . z > ( m == 9 || m == 11 || bare ? 0.14 : 0.35 ) || uPass == 1 && bare && m != 5 && r1 . w > 0.5;
{
s . dry = pick_( k3_ , 1.0 , s . dry );
live_ = live_ && ! k3_;
bool k4_ = k3_ && live_;
}
bool k5_ = live_;
float near  = clamp ( ( f . p . y - uHorizon ) / max ( 800.0 - uHorizon , 1.0 ) , 0.0 , 1.0 );
float L  = lit ( f . n );
float fine  = 1.0 - ( body ? 0.22 : 0.5 ) * f . detail;
vec3 c  = f . lab;
bool k6_ = k5_ && ( m == 11 && ARLES );
c = pick_( k6_ , c + ( vec3 ( 0.0 , 0.020 , - 0.016 ) ) , c );
bool k7_ = k5_ && ( plaster && c . z > 0.08 );
{
c . x = pick_( k7_ , c . x - ( 0.02 ) , c . x );
c . yz = pick_( k7_ , c . yz * ( 1.08 ) , c . yz );
}
c . x += ( m == 11 ? 0.09 : 0.14 ) * L;
c . yz += L > 0.0 ? vec2 ( - 0.002 , 0.034 ) * L : vec2 ( 0.030 , 0.040 ) * L;
float lamp  = 0.0;
vec3 gold  = c;
bool k8_ = k5_ && ( m <= 2 );
if ( k8_ ) for ( int i = 0 ; i < uGlows ; i ++ ) {
vec4 g  = uGlow [ i ];
float d  = length ( f . p - g . xy ) / g . z;
bool k9_ = d < 1.9;
{
float k  = g . w * exp ( - d * d * d );
bool k10_ = k9_ && ( ARLES );
{
bool k11_ = k10_ && ( k > lamp );
gold = pick_( k11_ , uGlowLab [ i ] , gold );
}
bool k12_ = k9_ && ! k10_;
c = pick_( k12_ , mix ( c , uGlowLab [ i ] , k ) , c );
lamp = pick_( k9_ , max ( lamp , k ) , lamp );
}
}
float broad  = comb ( f . p , 34.0 , 24.0 , 9u );
float wander  = vnoise ( f . p / vec2 ( 120.0 , 80.0 ) , 17u ) - 0.5;
float hue  = HUE [ m ] * ( 1.6 * wander + 1.5 * ( r1 . y - 0.5 ) );
vec4 load  = brushful ( f . p , land ? vec2 ( 52.0 , 30.0 ) * ( 0.55 + 0.6 * near ) : m == 7 ? vec2 ( 22.0 , 26.0 ) : m == 11 ? vec2 ( 24.0 , 20.0 ) : vec2 ( 40.0 , 26.0 ) , r1 . xy , 41u );
bool k13_ = k5_ && ( land );
{
float C  = length ( c . yz );
float day  = 1.0 - uNight;
float leaf  = smoothstep ( - 0.015 , - 0.045 , c . y );
float corn  = smoothstep ( 0.06 , 0.09 , c . z ) * smoothstep ( - 0.03 , 0.0 , c . y );
c . x = pick_( k13_ , c . x + ( 0.05 * corn * day ) , c . x );
c . yz = pick_( k13_ , rot ( c . yz , 0.16 * leaf * day ) * ( 1.0 + 0.38 * day * max ( leaf , corn ) * smoothstep ( 0.15 , 0.09 , C ) ) , c . yz );
hue = pick_( k13_ , hue * ( 1.0 - 0.75 * corn ) + 0.05 * corn , hue );
}
bool k14_ = k5_ && ( m == 13 );
{
float C  = length ( c . yz );
c . x = pick_( k14_ , c . x - ( 0.015 ) , c . x );
c . yz = pick_( k14_ , c . yz * ( 1.0 + 0.32 * ( 1.0 - 0.7 * uNight ) * smoothstep ( 0.03 , 0.07 , C ) * smoothstep ( 0.16 , 0.10 , C ) ) , c . yz );
}
bool k15_ = k5_ && ( body && m != 11 || m == 10 );
hue = pick_( k15_ , hue + ( ( m == 13 ? 0.85 : bare ? 0.30 : 0.40 ) * ( load . w - 0.45 ) * smoothstep ( 0.02 , 0.06 , length ( c . yz ) ) ) , hue );
bool k16_ = k5_ && ( plaster );
hue = pick_( k16_ , hue * ( 0.3 ) , hue );
vec4 shell  = vec4 ( 0.0 , 0.0 , 0.0 , - 1.0 );
float bow  = 0.0;
bool green  = c . y < - 0.03;
bool corn  = m == 6 && ! ARLES && ! green && c . z > 0.075;
bool k17_ = and_( k5_ , and_( and_( and_( and_( and_( and_( m == 6 , f . detail < 0.62 ) , ! ARLES ) , uNight < 0.5 ) , uPass != 3 ) , ( green || c . z > 0.075 ) ) , vnoise ( f . p / vec2 ( 230.0 , 90.0 ) + uSeed , 72u ) > 0.66 - 0.50 * near ) );
if ( k17_ ) shell = tuft ( f . p , ! green , bow );
float leafy  = 0.0;
float warm  = 0.0;
bool k18_ = k5_ && ( crown );
{
float n  = vnoise ( f . p / vec2 ( 62.0 , 52.0 ) + uSeed , 78u );
hue = pick_( k18_ , hue + ( 0.75 * ( n - 0.5 ) ) , hue );
warm = pick_( k18_ , pick_( cypress , 0.0 , smoothstep ( 0.58 , 0.78 , n ) ) , warm );
leafy = pick_( k18_ , ( cypress ? 0.45 : fir ? 0.42 : 0.75 ) * smoothstep ( - 0.015 , - 0.035 , c . y ) * smoothstep ( - 0.02 , 0.012 , c . z ) * ( 1.0 - 0.5 * uNight ) , leafy );
c . x = pick_( k18_ , c . x - ( 0.075 * leafy ) , c . x );
}
float calm  = pick_( m == 1 && ! ARLES , smoothstep ( 0.70 , 0.79 , uTube [ 0 ] . x ) , 0.0 );
bool rolled  = m == 2 && uNight < 0.5 && ! ARLES && length ( c . yz ) < 0.06 && c . x > 0.58;
bool grown  = shell . w >= 0.0;
bool k19_ = k5_ && ( grown );
{
hue = pick_( k19_ , hue + ( ( green ? 0.75 : 0.35 ) * ( shell . w - 0.5 ) ) , hue );
c . x = pick_( k19_ , c . x + ( 0.05 * ( fract ( shell . w * 7.0 ) - 0.5 ) ) , c . x );
}
s . clip = pick_( k5_ , m != 7 || uPass == 0 , s . clip );
bool k20_ = k5_ && ( uPass != 3 );
s . turn = pick_( k20_ , ( r1 . x - 0.5 ) * 2.0 * SPREAD [ m ] , s . turn );
s . bend = pick_( k5_ , BEND [ m ] * ( 1.5 * ( load . z * 2.0 - 1.0 ) + 0.7 * ( r0 . w - 0.5 ) ) , s . bend );
bool k21_ = k5_ && ( uPass == 0 );
{
float w  = ( plaster ? 0.02 : bare ? 0.06 : STEP [ m ] ) * ( 0.9 * broad + 0.9 * ( r1 . z - 0.5 ) ) - ( m == 7 ? 0.13 : m == 9 ? 0.03 : plaster ? 0.008 : bare ? 0.015 - 0.10 * ( load . x - 0.5 ) : land ? 0.030 - 0.10 * ( load . x - 0.5 ) : 0.055 );
bool k22_ = k21_ && ( bare );
hue = pick_( k22_ , hue + ( ( m == 5 ? 1.1 : 0.40 ) * ( load . w - 0.5 ) ) , hue );
s . lab = pick_( k21_ , pick_( m == 1 && ARLES , arlesAir ( c , gold , w * 10.0 , lamp , r0 . w , r0 . z ) , pick_( m == 1 , mix ( airTone ( c , w * 6.0 , f . air * 0.7 , broad , 0.5 ) , tone ( c , w * 0.7 , hue ) , max ( calm , smoothstep ( 0.05 , 0.5 , lamp ) ) ) , tone ( c , w , hue ) ) ) , s . lab );
bool k23_ = k21_ && ( grown );
s . lab = pick_( k23_ , tone ( c , ( green ? - 0.21 : - 0.09 ) * ( 1.0 - shell . z ) , hue + ( green ? 0.45 : - 0.30 ) * ( 1.0 - shell . z ) ) , s . lab );
bool k24_ = k21_ && ( corn );
s . lab = pick_( k24_ , vec3 ( s . lab . x + 0.005 , s . lab . yz * 0.88 ) , s . lab );
bool k25_ = k21_ && ( rolled );
{
s . lab = pick_( k25_ , mix ( uTube [ 2 ] , uTube [ 3 ] , 0.18 + 0.22 * broad ) , s . lab );
s . lab . x = pick_( k25_ , s . lab . x - ( 0.020 - 0.03 * ( r1 . z - 0.5 ) ) , s . lab . x );
}
bool k26_ = k21_ && ( crown );
{
float d  = - 0.17 + 0.07 * sunny + 0.05 * ( r1 . z - 0.5 );
s . lab = pick_( k26_ , leafGreen ( tone ( c , d , hue ) , d , warm , hue , leafy ) , s . lab );
}
bool k27_ = k21_ && ( m == 11 );
s . lab = pick_( k27_ , mix ( s . lab , vec3 ( c . x - 0.06 , - 0.040 , 0.066 ) , 0.55 ) , s . lab );
s . lab2 = pick_( k21_ , s . lab , s . lab2 );
s . lab2 . x = pick_( k21_ , s . lab2 . x - ( plaster ? 0.012 : air ? 0.045 - 0.035 * calm : 0.070 ) , s . lab2 . x );
s . height = pick_( k21_ , air ? 0.42 - 0.26 * calm : 0.70 , s . height );
s . dry = pick_( k21_ , 0.01 + ( corn ? 0.24 : 0.07 ) * r0 . z , s . dry );
s . soft = pick_( k21_ , 0.26 , s . soft );
s . wet = pick_( k21_ , 0.5 , s . wet );
s . foot = pick_( k21_ , pick ( ivec2 ( 0 , 6 ) , r1 . y ) , s . foot );
bool k28_ = k21_ && ( plaster );
{
s . foot = pick_( k28_ , pick ( ivec2 ( 19 , 3 ) , r1 . y ) , s . foot );
s . dry = pick_( k28_ , 0.0 , s . dry );
s . soft = pick_( k28_ , 0.12 , s . soft );
s . height = pick_( k28_ , 0.30 , s . height );
}
s . wid = pick_( k21_ , s . wid * ( mix ( 1.0 , fine , 0.7 ) * ( bare ? 1.9 : land ? 1.3 : 1.0 ) ) , s . wid );
s . len = pick_( k21_ , s . len * ( mix ( 1.0 , fine , 0.7 ) * ( 0.7 + 0.5 * r0 . w ) * ( bare ? 1.25 : 1.0 ) ) , s . len );
live_ = live_ && ! k21_;
bool k29_ = k21_ && live_;
}
bool k30_ = k5_ && live_;
s . len = pick_( k30_ , LEN [ m ] * uZoom * fine * ( 0.62 + 0.80 * r0 . z * r0 . z + 0.25 * r1 . y ) , s . len );
s . wid = pick_( k30_ , WID [ m ] * uZoom * mix ( 1.0 , fine , 0.7 ) * ( 0.66 + 0.68 * r0 . w ) , s . wid );
bool k31_ = k30_ && ( m <= 2 );
{
float by  = smoothstep ( 0.30 , 0.85 , f . conf ) * ( 1.0 - smoothstep ( 0.04 , 0.25 , lamp ) ) * ( m == 0 ? 0.45 : 1.0 );
s . len = pick_( k31_ , s . len * ( 1.0 - 0.45 * by ) , s . len );
s . turn = pick_( k31_ , s . turn + ( ( fract ( r1 . z * 7.3 ) - 0.5 ) * 1.5 * by ) , s . turn );
s . follow = pick_( k31_ , 1.0 - 0.7 * by , s . follow );
}
bool flat_  = m == 5 && uPass == 1 && r1 . w > 0.42;
bool k32_ = k30_ && ( bare );
{
s . len = pick_( k32_ , s . len * ( flat_ ? 1.6 : m == 5 ? 1.0 : 1.15 ) , s . len );
s . wid = pick_( k32_ , s . wid * ( flat_ ? 2.4 : m == 5 ? 1.15 : 1.5 ) , s . wid );
}
bool k33_ = k30_ && ( land );
{
s . len = pick_( k33_ , s . len * ( ( 0.62 + 0.65 * near ) * ( ARLES ? 0.72 : 1.0 ) ) , s . len );
s . wid = pick_( k33_ , s . wid * ( 0.74 + 0.46 * near ) , s . wid );
s . bend = pick_( k33_ , s . bend * ( ARLES ? 0.5 : 1.0 + 1.3 * near ) , s . bend );
s . turn = pick_( k33_ , s . turn + ( ( load . y - 0.5 ) * ( 0.35 + 0.5 * near ) + ( corn ? 2.8 * ( r1 . x - 0.5 ) : 0.0 ) ) , s . turn );
bool k34_ = k33_ && ( corn );
{
s . len = pick_( k34_ , s . len * ( 1.1 ) , s . len );
s . wid = pick_( k34_ , s . wid * ( 1.15 ) , s . wid );
}
}
bool k35_ = k30_ && ( grown );
{
s . len = pick_( k35_ , ( green ? clamp ( 0.95 / abs ( bow ) , 13.0 , 36.0 ) : clamp ( 0.74 / abs ( bow ) , 12.0 , 27.0 ) ) * ( 0.75 + 0.45 * r0 . z ) , s . len );
s . wid = pick_( k35_ , s . wid * ( green ? 1.08 : 0.92 ) , s . wid );
s . bend = pick_( k35_ , bow * s . len * ( green ? 1.0 : 1.3 ) , s . bend );
s . follow = pick_( k35_ , 0.0 , s . follow );
s . turn = pick_( k35_ , atan ( shell . y , shell . x ) - atan ( f . dir . y , f . dir . x ) + ( r1 . x - 0.5 ) * ( green ? 0.24 : 1.2 ) , s . turn );
}
bool k36_ = k30_ && ( cypress );
{
float edge  = smoothstep ( 0.22 , 0.55 , abs ( f . n . x ) );
s . len = pick_( k36_ , mix ( 15.0 , 31.0 , r0 . z ) * uZoom , s . len );
s . wid = pick_( k36_ , mix ( 3.8 , 6.2 , r0 . w ) * uZoom , s . wid );
s . follow = pick_( k36_ , 1.0 - 0.6 * edge , s . follow );
s . turn = pick_( k36_ , ( r1 . x - 0.5 ) * 0.34 + edge * sign ( f . n . x ) * ( 0.10 + 0.34 * r1 . y ) , s . turn );
s . bend = pick_( k36_ , - 0.45 * edge * sign ( f . n . x ) , s . bend );
}
bool k37_ = k30_ && ! k36_;
bool k38_ = k37_ && ( fir );
{
vec2 d  = normalize ( vec2 ( 1.25 * f . n . x , 0.62 + 0.25 * f . n . y ) );
s . len = pick_( k38_ , mix ( 12.0 , 21.0 , r0 . z ) * uZoom , s . len );
s . wid = pick_( k38_ , mix ( 4.2 , 6.4 , r0 . w ) * uZoom , s . wid );
s . follow = pick_( k38_ , 0.0 , s . follow );
s . bend = pick_( k38_ , - 0.5 * f . n . x , s . bend );
s . turn = pick_( k38_ , atan ( d . y , d . x ) - atan ( f . dir . y , f . dir . x ) + ( r1 . x - 0.5 ) * 0.5 , s . turn );
}
bool k39_ = k37_ && ! k38_;
bool k40_ = k39_ && ( clump );
{
vec2 d  = normalize ( vec2 ( 1.1 * f . n . x , 0.45 * f . n . y - 0.62 ) );
s . len = pick_( k40_ , mix ( 12.0 , uPass == 3 ? 17.0 : 20.0 , r0 . z ) * uZoom , s . len );
s . wid = pick_( k40_ , mix ( 5.4 , uPass == 3 ? 7.0 : 8.0 , r0 . w ) * uZoom , s . wid );
s . follow = pick_( k40_ , 0.0 , s . follow );
s . bend = pick_( k40_ , 0.65 * f . n . x + 0.3 * ( r1 . y - 0.5 ) , s . bend );
s . turn = pick_( k40_ , atan ( d . y , d . x ) - atan ( f . dir . y , f . dir . x ) + ( r1 . x - 0.5 ) * 0.5 , s . turn );
}
bool k41_ = k30_ && ( ARLES && m == 9 );
{
s . len = pick_( k41_ , s . len * ( 1.35 ) , s . len );
s . wid = pick_( k41_ , s . wid * ( 1.25 ) , s . wid );
}
bool k42_ = k30_ && ( ARLES && m <= 1 );
{
s . len = pick_( k42_ , s . len * ( 0.62 ) , s . len );
s . wid = pick_( k42_ , s . wid * ( 1.25 ) , s . wid );
bool k43_ = k42_ && ( m == 1 );
{
s . len = pick_( k43_ , mix ( s . len , 24.0 * uZoom , lamp ) , s . len );
s . wid = pick_( k43_ , mix ( s . wid , 6.4 * uZoom , lamp ) , s . wid );
}
}
bool k44_ = k30_ && ( plaster );
{
bool k45_ = k44_ && ( uPass == 2 || r1 . w < 0.36 );
{
s . dry = pick_( k45_ , 1.0 , s . dry );
live_ = live_ && ! k45_;
bool k46_ = k45_ && live_;
}
bool k47_ = k44_ && live_;
bool up  = 0.55 * load . y + 0.45 * r0 . x < 0.62;
s . len = pick_( k47_ , mix ( 24.0 , 44.0 , r0 . z ) * uZoom , s . len );
s . wid = pick_( k47_ , mix ( 11.0 , 16.5 , r0 . w ) * uZoom , s . wid );
s . bend = pick_( k47_ , 0.0 , s . bend );
s . follow = pick_( k47_ , s . bend , s . follow );
s . turn = pick_( k47_ , ( up ? PI * 0.5 : 0.0 ) - atan ( f . dir . y , f . dir . x ) + ( r1 . x - 0.5 ) * 0.30 , s . turn );
}
bool k48_ = k30_ && live_;
s . foot = pick_( k48_ , pick_( plaster , pick ( ivec2 ( 19 , 3 ) , r1 . y ) , pick_( s . len < 13.0 * uZoom , pick ( ivec2 ( 6 , 3 ) , r1 . y ) , pick_( m == 2 || m == 3 || m == 6 || m == 7 , pick ( ivec2 ( 14 , 5 ) , r1 . y ) , pick ( ivec2 ( 0 , 6 ) , r1 . y ) ) ) ) , s . foot );
float lane  = comb ( f . p , 6.8 , 11.0 , 3u );
float v  = air || m == 4 ? 0.80 * lane + 0.32 * broad + 0.24 * ( r1 . z * 2.0 - 1.0 ) : 0.40 * lane + 0.26 * broad + 0.52 * ( load . x * 2.0 - 1.0 ) + 0.18 * ( r1 . z * 2.0 - 1.0 );
bool accent  = uPass == 2;
bool k49_ = k48_ && ( accent );
{
v = pick_( k49_ , ( ( air || m == 4 ? r1 . z : 0.7 * load . y + 0.3 * r1 . z ) + 0.38 * lane < 0.5 ? - 1.0 : 1.0 ) * ( 0.85 + 0.4 * r0 . w ) + 0.3 * lane , v );
s . len = pick_( k49_ , s . len * ( 1.2 ) , s . len );
s . wid = pick_( k49_ , s . wid * ( 0.80 ) , s . wid );
}
bool k50_ = k48_ && ( grown );
{
v = pick_( k50_ , mix ( green ? - 1.9 : - 0.9 , green ? 0.55 : 0.85 , shell . z ) + 0.45 * ( r1 . z * 2.0 - 1.0 ) + 0.25 * lane , v );
hue = pick_( k50_ , hue + ( green ? 0.45 * ( 1.0 - shell . z ) + 0.30 * ( load . y - 0.5 ) : 0.16 * ( load . y - 0.5 ) ) , hue );
bool k51_ = k50_ && ( ! green && shell . z > 0.93 );
{
v = pick_( k51_ , - 0.95 , v );
hue = pick_( k51_ , - 0.15 , hue );
s . wid = pick_( k51_ , s . wid * ( 0.8 ) , s . wid );
s . len = pick_( k51_ , s . len * ( 1.3 ) , s . len );
s . bend = pick_( k51_ , s . bend * ( 1.3 ) , s . bend );
}
}
bool k52_ = k48_ && ( corn );
v = pick_( k52_ , v * ( accent ? 0.70 : 0.85 ) , v );
bool k53_ = k48_ && ( crown );
{
v = pick_( k53_ , ( pick_( cypress , 0.42 - 1.05 * smoothstep ( 0.12 , 0.50 , abs ( f . n . x ) ) , 0.95 * sunny - 0.12 ) ) + 0.50 * ( load . x * 2.0 - 1.0 ) + 0.45 * ( r1 . z * 2.0 - 1.0 ) , v );
s . wid = pick_( k53_ , min ( s . wid , 8.4 * uZoom ) , s . wid );
}
bool k54_ = k48_ && ( m == 1 && ARLES );
{
s . lab = pick_( k54_ , arlesAir ( c , gold , v , lamp , r0 . w , r0 . z ) , s . lab );
s . lab2 = pick_( k54_ , arlesAir ( c , gold , v + ( r1 . y - 0.4 ) * 0.9 , lamp , r0 . w , 0.5 ) , s . lab2 );
s . height = pick_( k54_ , s . height * ( 1.15 ) , s . height );
}
bool k55_ = k48_ && ! k54_;
bool k56_ = k55_ && ( m == 1 );
{
v = pick_( k56_ , v * ( 1.0 - 0.75 * lamp ) , v );
float light  = mix ( f . air , 0.35 , lamp );
s . lab = pick_( k56_ , airTone ( c , v , light , broad , r1 . x ) , s . lab );
s . lab2 = pick_( k56_ , airTone ( c , v + ( r1 . y - 0.4 ) * 0.8 , light , broad , 0.5 ) , s . lab2 );
bool k57_ = k56_ && ( lamp > 0.0 );
{
float k  = smoothstep ( 0.05 , 0.6 , lamp );
s . lab = pick_( k57_ , mix ( s . lab , tone ( c , v * 0.07 , ( r1 . y - 0.5 ) * 0.7 ) , k ) , s . lab );
s . lab2 = pick_( k57_ , mix ( s . lab2 , tone ( c , v * 0.07 + 0.05 , ( r1 . x - 0.5 ) * 0.7 ) , k ) , s . lab2 );
}
}
bool k58_ = k55_ && ! k56_;
bool k59_ = k58_ && ( rolled );
{
float k  = 0.72 + 2.4 * ( c . x - 0.77 ) + 0.9 * L + 0.9 * ( load . x - 0.5 ) + 0.22 * v;
vec4 u  = puff ( f . p );
float R  = max ( abs ( u . z ) , 9.0 );
float own  = 0.5 * s . turn;
k -= 0.34 * smoothstep ( 0.35 , 0.95 , u . w ) * smoothstep ( 9.0 , 20.0 , abs ( u . z ) );
vec3 t  = k > 0.56 ? uTube [ 2 ] : k > 0.28 ? mix ( uTube [ 2 ] , uTube [ 1 ] , load . y < 0.6 ? 0.25 : 0.45 ) : mix ( uTube [ 2 ] , load . y < 0.7 ? uTube [ 3 ] : uTube [ 1 ] , 0.62 );
t . x -= 0.030;
s . lab = pick_( k59_ , mix ( t , c , 0.06 ) , s . lab );
s . lab . x = pick_( k59_ , s . lab . x + ( 0.03 * ( r1 . z - 0.5 ) ) , s . lab . x );
s . lab2 = pick_( k59_ , s . lab + vec3 ( 0.05 * ( r1 . y - 0.4 ) , 0.0 , 0.0 ) , s . lab2 );
s . wid = pick_( k59_ , mix ( 9.5 , 15.5 , r0 . w ) * uZoom , s . wid );
s . len = pick_( k59_ , clamp ( 1.7 * R , 20.0 , 46.0 ) * ( 0.75 + 0.5 * r0 . z ) * uZoom , s . len );
s . turn = pick_( k59_ , atan ( u . y , u . x ) - atan ( f . dir . y , f . dir . x ) + 0.4 * ( r1 . x - 0.5 ) , s . turn );
s . follow = pick_( k59_ , 0.0 , s . follow );
s . bend = pick_( k59_ , clamp ( s . len / R , 0.0 , 1.9 ) * sign ( u . z ) , s . bend );
vec2 e  = rot ( f . dir , s . turn ) * 0.5 * s . len;
bool k60_ = and_( k59_ , or_( abs ( idAt ( f . p + e ) . r * 255.0 - 2.0 ) > 0.5 , abs ( idAt ( f . p - e ) . r * 255.0 - 2.0 ) > 0.5 ) );
{
s . turn = pick_( k60_ , own , s . turn );
s . follow = pick_( k60_ , 1.0 , s . follow );
s . bend = pick_( k60_ , 1.4 * ( load . z - 0.5 ) , s . bend );
s . len = pick_( k60_ , min ( s . len , 26.0 * uZoom ) , s . len );
}
}
bool k61_ = k58_ && ! k59_;
bool k62_ = k61_ && ( plaster );
{
s . lab = pick_( k62_ , tone ( c , 0.011 * ( r1 . z * 2.0 - 1.0 ) + 0.020 * wander , 0.12 * ( r0 . w - 0.5 ) + 0.18 * wander ) , s . lab );
s . lab2 = pick_( k62_ , tone ( s . lab , 0.012 , 0.0 ) , s . lab2 );
}
bool k63_ = k61_ && ! k62_;
bool k64_ = k63_ && ( m == 0 );
{
float w  = v * STEP [ 0 ] * 1.35 + 0.07 * ( f . air - 0.40 );
s . lab = pick_( k64_ , tone ( c , w , hue ) , s . lab );
s . lab2 = pick_( k64_ , tone ( c , w + ( r1 . y - 0.45 ) * 0.10 , hue ) , s . lab2 );
bool k65_ = k64_ && ( v < - 0.45 && r1 . x < 0.45 );
{
s . lab = pick_( k65_ , mix ( c + vec3 ( - 0.13 , 0.010 , - 0.050 ) , uTube [ 0 ] , 0.35 ) , s . lab );
s . lab2 = pick_( k65_ , c , s . lab2 );
s . wid = pick_( k65_ , s . wid * ( 0.72 ) , s . wid );
s . len = pick_( k65_ , s . len * ( 1.15 ) , s . len );
}
}
bool k66_ = k63_ && ! k64_;
bool k67_ = k66_ && ( m == 11 );
{
float w  = v * 0.046 + 0.05 * L;
float q  = 3.4 * ( c . x - 0.745 ) + 0.7 * L + 0.12 * v + 0.30 * broad + 0.9 * ( load . w - 0.5 ) + 0.2 * ( r1 . x - 0.5 );
float k  = 0.55 - 0.20 * smoothstep ( 0.85 , 1.0 , f . detail );
s . lab = pick_( k67_ , tone ( c , w , hue ) , s . lab );
s . lab2 = pick_( k67_ , tone ( c , w + ( r1 . y - 0.4 ) * 0.10 , hue * 0.5 ) , s . lab2 );
bool warm  = load . y < 0.22;
vec3 t  = q > 0.34 ? vec3 ( min ( c . x + 0.08 , 0.93 ) , - 0.020 , 0.078 ) : q > 0.04 ? ( load . y > 0.45 ? vec3 ( c . x - 0.02 , 0.026 , 0.092 ) : vec3 ( c . x - 0.02 , 0.050 , 0.060 ) ) : q > - 0.42 ? vec3 ( c . x - 0.04 , - 0.048 , 0.076 ) : warm ? vec3 ( c . x - 0.10 , 0.050 , 0.075 ) : vec3 ( c . x - 0.07 , ARLES ? - 0.036 : - 0.048 , 0.060 );
bool k68_ = k67_ && ( ARLES );
t . yz = pick_( k68_ , t . yz + ( vec2 ( 0.016 , - 0.010 ) ) , t . yz );
bool k69_ = k67_ && ( f . detail > 0.74 && load . z < 0.34 && q < 0.34 );
{
t = pick_( k69_ , vec3 ( c . x - 0.05 , - 0.052 , 0.022 ) , t );
v = pick_( k69_ , 1.0 , v );
}
bool k70_ = k67_ && ( abs ( v ) > 0.12 || q < - 0.42 );
s . lab = pick_( k70_ , mix ( s . lab , t , k ) , s . lab );
}
bool k71_ = k66_ && ! k67_;
bool k72_ = k71_ && ( crown );
{
float w  = v * 0.18;
s . lab = pick_( k72_ , leafGreen ( tone ( c , w , hue ) , w , warm , hue , leafy ) , s . lab );
s . lab2 = pick_( k72_ , s . lab + vec3 ( ( r1 . y - 0.35 ) * 0.08 , 0.0 , 0.006 ) , s . lab2 );
}
bool k73_ = k71_ && ! k72_;
{
float w  = v * STEP [ m ] * ( bare && m == 10 ? 0.75 : flat_ ? 0.8 : 1.45 );
bool k74_ = k73_ && ( flat_ );
hue = pick_( k74_ , hue + ( 1.1 * ( load . w - 0.5 ) ) , hue );
s . lab = pick_( k73_ , tone ( c , w , hue ) , s . lab );
s . lab2 = pick_( k73_ , tone ( c , w + ( r1 . y - 0.45 ) * 0.13 , hue * 0.5 ) , s . lab2 );
}
bool k75_ = k48_ && ( ( m == 5 || m == 6 ) && fract ( r1 . x * 17.0 ) < ( ARLES ? ( c . z > 0.03 ? 0.07 : 0.24 ) : 0.03 - 0.02 * uNight ) );
{
s . lab = pick_( k75_ , pick_( ARLES , opposite ( c ) , mix ( c , opposite ( c ) , 0.6 ) ) , s . lab );
bool k76_ = k75_ && ( grown && shell . z > 0.4 );
s . lab = pick_( k76_ , green ? vec3 ( 0.90 , - 0.022 , 0.032 ) : vec3 ( 0.93 , - 0.012 , 0.085 ) , s . lab );
s . lab2 = pick_( k75_ , tone ( s . lab , 0.06 , 0.0 ) , s . lab2 );
}
bool k77_ = k48_ && ( m == 7 && f . bulge > 0.1 );
{
float rim  = smoothstep ( 0.38 , 0.78 , length ( f . n . xy ) );
bool k78_ = k77_ && ( rim > r1 . z );
{
vec2 o  = normalize ( f . n . xy + 1e-4 );
float a  = atan ( f . dir . x * o . y - f . dir . y * o . x , dot ( f . dir , o ) );
bool k79_ = k78_ && ( crown );
{
s . p = pick_( k79_ , s . p + ( o * ( 1.0 + 6.0 * r0 . w ) * uZoom ) , s . p );
}
bool k80_ = k78_ && ! k79_;
{
s . turn = pick_( k80_ , s . turn + ( clamp ( abs ( a ) > 1.5708 ? a - sign ( a ) * PI : a , - 1.2 , 1.2 ) * 0.85 ) , s . turn );
s . p = pick_( k80_ , s . p + ( o * ( 3.0 + 7.0 * r0 . w ) * uZoom ) , s . p );
s . len = pick_( k80_ , s . len * ( 0.75 + 0.5 * r1 . y ) , s . len );
s . follow = pick_( k80_ , 0.3 , s . follow );
}
}
}
bool k81_ = k48_ && ( tiny );
{
s . len = pick_( k81_ , mix ( 7.0 , 14.0 , r0 . z ) * uZoom , s . len );
s . wid = pick_( k81_ , mix ( 2.6 , 4.2 , r0 . w ) * uZoom , s . wid );
s . lab = pick_( k81_ , f . lab + vec3 ( ( r1 . x - 0.5 ) * 0.06 , ( r1 . yz - 0.5 ) * 0.02 ) , s . lab );
s . lab2 = pick_( k81_ , s . lab + vec3 ( 0.05 * ( r1 . y - 0.4 ) , 0.0 , 0.0 ) , s . lab2 );
s . foot = pick_( k81_ , pick ( ivec2 ( 0 , 6 ) , r1 . y ) , s . foot );
s . bend = pick_( k81_ , 0.0 , s . bend );
s . height = pick_( k81_ , 0.7 , s . height );
s . dry = pick_( k81_ , mix ( 0.55 , 0.10 , care ) , s . dry );
s . soft = pick_( k81_ , 0.25 , s . soft );
s . wet = pick_( k81_ , 0.0 , s . wet );
s . clip = pick_( k81_ , true , s . clip );
live_ = live_ && ! k81_;
bool k82_ = k81_ && live_;
}
bool k83_ = k48_ && live_;
s . dry = pick_( k83_ , 0.08 + 0.34 * r1 . x * r1 . x , s . dry );
s . soft = pick_( k83_ , mix ( 0.14 , 0.50 , r1 . y ) , s . soft );
s . wet = pick_( k83_ , min ( 0.95 , ( m == 5 || m == 6 ? 1.25 : 0.8 ) * smoothstep ( 0.25 , 1.0 , r0 . x * 0.5 + r1 . z * 0.5 ) * ( accent ? 0.6 : 1.0 ) ) , s . wet );
s . height = pick_( k83_ , TALL [ m ] * ( 0.65 + 0.65 * r0 . w ) * ( accent ? 1.2 : 1.0 ) * ( rolled ? 0.54 : 1.0 ) , s . height );
bool k84_ = k83_ && ( rolled );
{
s . dry = pick_( k84_ , s . dry * ( 0.5 ) , s . dry );
s . wet = pick_( k84_ , 0.25 + 0.4 * r0 . x , s . wet );
}
bool k85_ = k83_ && ( m == 1 && calm > 0.0 );
{
s . height = pick_( k85_ , s . height * ( 1.0 - 0.74 * calm ) , s . height );
s . dry = pick_( k85_ , s . dry * ( 1.0 - 0.5 * calm ) , s . dry );
s . wid = pick_( k85_ , s . wid * ( 1.0 + 0.35 * calm ) , s . wid );
}
bool k86_ = k83_ && ( crown );
{
s . dry = pick_( k86_ , 0.03 + 0.18 * r1 . x * r1 . x , s . dry );
s . soft = pick_( k86_ , 0.14 , s . soft );
s . wet = pick_( k86_ , 0.12 , s . wet );
s . height = pick_( k86_ , 0.85 + 0.6 * r0 . y , s . height );
}
bool k87_ = k83_ && ( plaster );
{
s . dry = pick_( k87_ , 0.10 , s . dry );
s . soft = pick_( k87_ , 0.16 , s . soft );
s . wet = pick_( k87_ , 0.0 , s . wet );
s . height = pick_( k87_ , 0.40 + 0.30 * r0 . y , s . height );
}
bool k88_ = k83_ && ( m == 11 );
{
s . dry = pick_( k88_ , s . dry * ( 0.5 ) , s . dry );
s . soft = pick_( k88_ , 0.45 + 0.3 * r1 . y , s . soft );
s . wet = pick_( k88_ , 0.35 + 0.5 * r0 . x , s . wet );
}
float ride  = m == 1 || m == 3 ? 7.0 : m == 0 || m == 2 ? 3.5 : m == 4 ? 4.0 : 0.0;
bool k89_ = k83_ && ( ride > 0.0 );
{
float T  = 5.0 + 3.0 * r0 . z;
float ph  = fract ( uTime / T + r1 . w );
float e  = smoothstep ( 0.0 , 0.24 , ph ) * smoothstep ( 1.0 , 0.76 , ph );
float go  = dot ( pick_( m == 4 , vec2 ( 1.0 , 1.8 * smoothstep ( 0.6 , 0.9 , abs ( f . dir . y ) ) ) , wind ( f . p ) ) , f . dir ) * ride * T * ( ph - 0.5 );
bool k90_ = k89_ && ( ph > 0.5 && m != 4 );
{
vec2 up  = - f . dir * sign ( go );
float here  = part ( f . p );
if ( k90_ ) for ( int i = 1 ; i <= 4 ; i ++ ) {
bool k91_ = abs ( part ( f . p + up * 0.125 * ride * T * float ( i ) ) - here ) > 0.002;
{
go = pick_( k91_ , 0.0 , go );
if ( k91_ ) break;
}
}
}
vec2 d  = f . dir * sign ( go );
float leg  = abs ( go ) / 3.0;
float me  = part ( s . p );
if ( k89_ ) for ( int i = 0 ; i < 3 ; i ++ ) {
bool k92_ = abs ( part ( s . p + d * leg ) - me ) > 0.002;
{
if ( k92_ ) for ( float w = leg * 0.5 ; w > 0.4 ; w *= 0.5 ) {
bool k93_ = abs ( part ( s . p + d * w ) - me ) < 0.002;
s . p = pick_( k93_ , s . p + ( d * w ) , s . p );
}
if ( k92_ ) break;
}
s . p += d * leg;
vec2 n  = flowAt ( s . p );
d = dot ( n , d ) < 0.0 ? - n : n;
}
s . dry = pick_( k89_ , mix ( 1.0 , s . dry , e ) , s . dry );
s . len = pick_( k89_ , s . len * ( 0.45 + 0.55 * e ) , s . len );
}
bool k94_ = k83_ && ! k89_;
bool k95_ = k94_ && ( m == 6 || m == 7 );
s . turn = pick_( k95_ , s . turn + ( ( m == 6 ? 0.10 : 0.07 ) * sin ( uTime * 0.9 - f . p . x * 0.011 + f . p . y * 0.006 + r1 . w * 0.8 ) ) , s . turn );
}
void plan_ ( ) {
bool live_ = true;
ivec2 at  = ivec2 ( gl_FragCoord . xy );
int inst  = ( at . y - uRow ) * 256 + at . x;
o3 = vec4 ( 0.0 );
o2 = o3;
o1 = o2;
o0 = o1;
bool k1_ = inst >= ( uPicked < 0 ? uGrid . x * uGrid . y : uPicked );
live_ = live_ && ! k1_;
bool k2_ = live_;
uint n  = cellOf ( inst );
uint key  = n * 3u + uSalt * 7919u;
vec4 r0  = rnd4 ( key );
vec4 r1  = rnd4 ( key ^ 0x5bd1e995u );
vec2 cell  = ( vec2 ( float ( n % uint ( uGrid . x ) ) , float ( n / uint ( uGrid . x ) ) ) + 0.5 ) / vec2 ( uGrid ) * BOARD;
Field f ;
f . cell = cell;
f . p = cell + ( r0 . xy - 0.5 ) * uJitter / vec2 ( uGrid ) * BOARD;
vec2 q  = clamp ( f . p , vec2 ( 0.0 ) , BOARD ) / BOARD;
vec4 id  = idAt ( f . p );
vec4 fl  = textureLod ( uFlow , q , 0.0 );
vec4 fo  = textureLod ( uForm , q , 0.0 );
f . mat = int ( id . r * 255.0 + 0.5 );
f . glow = id . a;
f . lab = toLab ( textureLod ( uAlbedo , clamp ( inward ( f . p , 5.0 ) , vec2 ( 0.0 ) , BOARD ) / BOARD , uLod ) . rgb );
f . dir = half_ ( fl . xy );
f . conf = fl . z;
f . air = max ( fl . w - 1.0 , 0.0 );
f . n = vec3 ( fo . xy , sqrt ( max ( 1.0 - dot ( fo . xy , fo . xy ) , 0.02 ) ) );
f . h = fo . z;
f . bulge = fo . w;
f . detail = textureLod ( uGuide , q , 0.0 ) . a;
Stroke s ;
s . p = f . p;
s . len = uSize . x;
s . wid = uSize . y;
s . turn = 0.0;
s . bend = 0.0;
s . follow = 1.0;
s . lab2 = f . lab;
s . lab = s . lab2;
s . dry = 0.12;
s . soft = 0.25;
s . height = 1.0;
s . foot = 0.0;
s . wet = 0.0;
s . clip = false;
if ( k2_ ) hand ( s , f , r0 , r1 );
bool k3_ = k2_ && ( s . dry > 0.97 || s . len < 0.4 || s . wid < 0.2 );
live_ = live_ && ! k3_;
bool k4_ = k2_ && live_;
float over  = ! s . clip ? - 1.0 : f . mat == 5 || f . mat == 6 ? 5.0 : f . mat <= 3 && f . mat > 0 ? 0.8 + 0.25 * s . wid : 0.8;
vec2 dir  = rot ( flowAt ( s . p ) , s . turn );
vec2 end [ 2 ];
float run ; if ( k4_ ) run = trace ( s , dir , over , s . clip && f . mat <= 3 && f . mat > 0 ? 21.0 : 0.0 , end );
bool k5_ = k4_ && ( run < 2.0 );
live_ = live_ && ! k5_;
bool k6_ = k4_ && live_;
s . wid = min ( s . wid , max ( 1.8 , 0.45 * run ) );
bool k7_ = k6_ && ( r1 . w < 0.35 );
{
dir = pick_( k7_ , - dir , dir );
vec2 e  = end [ 0 ];
end [ 0 ] = pick_( k7_ , end [ 1 ] , end [ 0 ] );
end [ 1 ] = pick_( k7_ , e , end [ 1 ] );
}
o0 = pick_( k6_ , vec4 ( s . p - cell , end [ 0 ] ) , o0 );
o1 = pick_( k6_ , vec4 ( end [ 1 ] , atan ( dir . y , dir . x ) , r0 . w < 0.5 ? - s . wid : s . wid ) , o1 );
o2 = pick_( k6_ , vec4 ( fromLab ( s . lab ) , s . dry ) , o2 );
vec3 two  = fromLab ( s . lab2 );
o3 = pick_( k6_ , vec4 ( s . foot + min ( s . wet , 0.96 ) , floor ( min ( s . height , 3.0 ) * 20.0 + 0.5 ) + min ( s . soft , 0.9 ) , floor ( two . r * 31.0 + r0 . x * 0.999 ) * 64.0 + floor ( two . g * 63.0 + 0.5 ) , two . b ) , o3 );
}
uniform int uQuarter ; void inner_ ( ) {
plan_ (  );
oAll = uQuarter == 0 ? o0 : uQuarter == 1 ? o1 : uQuarter == 2 ? o2 : o3;
}
void main ( ) {
inner_ (  );
bool k1_ = isnan ( oAll . x );
oAll . x = pick_( k1_ , 0.0 , oAll . x );
}
