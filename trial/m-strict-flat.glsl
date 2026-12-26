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
uniform float uTime , uNight , uHorizon , uSeed , uImagination ; uniform vec3 uKey ; uniform vec4 uLights [ 12 ] ; uniform int uLightCount ; uniform ivec2 uGrid ; uniform uint uStride , uSalt ; uniform vec2 uSize ; uniform float uJitter , uLod ; uniform int uPass , uRow ; layout ( location = 0 ) out vec4 oAll ; vec4 o0 , o1 , o2 , o3 ; uniform sampler2D uAlbedo , uFlow , uForm , uGuide , uIds , uMirror ; struct Field { vec2 p ; vec3 lab ; vec2 dir ; float conf ; vec3 n ; float h , bulge , detail , glow ; int mat , part ; } ; struct Touch { vec2 p ; float ang , bend , len , wid ; vec3 lab , lab2 ; float alpha ; float dry ; float height , brush ; } ; uniform sampler2D uInk ; uniform vec4 uDaub [ 6 ] ; uniform int uDaubs ; uniform vec3 uBehind [ 6 ] ; uniform float uRim ; int daubAt ( vec2 q ) {
vec4 k  = texelFetch ( uInk , ivec2 ( clamp ( q , vec2 ( 0.0 ) , BOARD - 1.0 ) ) , 0 );
bool k1_ = k . a > 0.03;
if ( k1_ ) for ( int i = 0 ; i < uDaubs ; i ++ ) {
bool k2_ = distance ( k . rgb / k . a , uDaub [ i ] . rgb ) < 0.03;
if ( k2_ ) return int ( uDaub [ i ] . w ) + 1;
}
return 0;
}
vec4 idAt ( vec2 q ) {
bool live_ = true;
vec4 back_ = vec4(0);
vec4 a  = texelFetch ( uIds , ivec2 ( clamp ( q , vec2 ( 0.0 ) , BOARD - 1.0 ) ) , 0 );
bool k1_ = uDaubs > 0 && int ( a . r * 255.0 + 0.5 ) == 14;
{
int d  = daubAt ( q );
bool k2_ = k1_ && ( d > 0 );
back_ = pick_( k2_ && live_ , vec4 ( d == 1 ? 1.0 : 6.0 , 0.0 , 0.0 , 0.0 ) / 255.0 , back_ );
live_ = live_ && ! ( k2_ && live_ );
}
back_ = pick_( live_ , a , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
vec3 colourAt ( vec2 q , float lod ) {
bool live_ = true;
vec3 back_ = vec3(0);
bool k1_ = uDaubs > 0 && int ( texelFetch ( uIds , ivec2 ( clamp ( q , vec2 ( 0.0 ) , BOARD - 1.0 ) ) , 0 ) . r * 255.0 + 0.5 ) == 14;
{
int d  = daubAt ( q );
bool k2_ = k1_ && ( d > 0 );
{
int k  = d == 1 ? 0 : 3;
float t  = 2.0 * clamp ( d == 1 ? q . y / max ( uRim , 1.0 ) : ( q . y - uRim ) / max ( 800.0 - uRim , 1.0 ) , 0.0 , 1.0 );
back_ = pick_( k2_ && live_ , toLab ( mix ( uBehind [ k + int ( min ( t , 1.0 ) ) ] , uBehind [ k + 1 + int ( min ( t , 1.0 ) ) ] , t < 1.0 ? t : t - 1.0 ) ) , back_ );
live_ = live_ && ! ( k2_ && live_ );
}
}
back_ = pick_( live_ , toLab ( textureLod ( uAlbedo , clamp ( q , vec2 ( 0.0 ) , BOARD ) / BOARD , lod ) . rgb ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
int matAt ( vec2 q ) {
return int ( idAt ( q ) . r * 255.0 + 0.5 );
}
int partAt ( vec2 q ) {
return int ( idAt ( q ) . g * 255.0 + 0.5 );
}
uvec2 pcg ( uvec2 v ) {
uvec2 s  = v * 747796405u + 2891336453u;
uvec2 w  = ( ( s >> ( ( s >> 28u ) + 4u ) ) ^ s ) * 277803737u;
return ( w >> 22u ) ^ w;
}
uvec4 pcg ( uvec4 v ) {
uvec4 s  = v * 747796405u + 2891336453u;
uvec4 w  = ( ( s >> ( ( s >> 28u ) + 4u ) ) ^ s ) * 277803737u;
return ( w >> 22u ) ^ w;
}
float grain ( vec2 x , uint s ) {
uvec2 i  = uvec2 ( ivec2 ( floor ( x ) ) );
vec2 f  = fract ( x );
f = f * f * f * ( f * ( f * 6.0 - 15.0 ) + 10.0 );
vec4 h  = vec4 ( pcg ( uvec4 ( i . x , i . x + 1u , i . x , i . x + 1u ) + pcg ( uvec2 ( i . y , i . y + 1u ) + pcg ( s ) ) . xxyy ) >> 8u ) / 16777216.0;
vec2 m  = mix ( h . xz , h . yw , f . x );
return mix ( m . x , m . y , f . y );
}
float grain ( vec2 x ) {
return grain ( x , 0u );
}

#define TIMES(n) (n + min(uPass, 0))
float strata ( vec2 x , int oct ) {
float a  = 0.5;
float r  = 0.0;
float n  = 0.0;
for ( int i = 0 ; i < TIMES ( oct ) ; i ++ ) {
r += a * grain ( x , uint ( i ) * 17u + 3u );
n += a;
a *= 0.5;
x = mat2 ( 1.6 , 1.2 , - 1.2 , 1.6 ) * x;
}
return r / n;
}

#define vnoise grain

#define fbm strata
uniform vec3 uTubes [ 23 ] ; uniform int uPlace , uMode ; uniform float uCloudy , uStorm , uTurn ; uniform vec2 uSky , uLuck ; float lucky ( vec2 q , uint s ) {
float a  = 0.0;
for ( int i = uTurn < 1.0 ? 0 : 1 ; i < 2 ; i ++ ) {
float b  = vnoise ( q + ( i == 0 ? uLuck . x : uLuck . y ) , s );
a = i == 0 || uTurn >= 1.0 ? b : mix ( a , b , uTurn );
}
return a;
}

#define C_skyHigh uTubes[0]

#define C_skyLow uTubes[1]

#define C_cloud uTubes[2]

#define C_cloudShade uTubes[3]

#define C_sun uTubes[4]

#define C_sunGlow uTubes[5]

#define C_moon uTubes[6]

#define C_moonGlow uTubes[7]

#define C_water uTubes[8]

#define C_waterLight uTubes[9]

#define C_waterDeep uTubes[10]

#define C_foliage uTubes[11]

#define C_foliageLight uTubes[12]

#define C_foliageDark uTubes[13]

#define C_petal uTubes[14]

#define C_petalAlt uTubes[15]

#define C_pollen uTubes[16]

#define C_shadow uTubes[17]

#define C_hill uTubes[18]

#define C_hillFar uTubes[19]

#define C_ground uTubes[20]

#define C_fruit uTubes[21]

#define C_snow uTubes[22]
const vec2 TOUCH = vec2 ( 0.0 , 4.0 ) , DRAG = vec2 ( 4.0 , 3.0 ) , COMMA = vec2 ( 7.0 , 3.0 ) , LEAF = vec2 ( 17.0 , 3.0 ) , SLAB = vec2 ( 10.0 , 2.0 ) , SCRUB = vec2 ( 12.0 , 3.0 ) ; float lit ( vec3 n ) {
return ( dot ( n , uKey ) - uKey . z ) * ( uMode == 1 ? 0.35 : 1.0 );
}
float pick ( vec2 range , float r ) {
return range . x + floor ( r * range . y * 0.999 );
}
float even ( float r ) {
return r * 2.0 - 1.0;
}
float fall ( float a , float b , float x ) {
return 1.0 - smoothstep ( b , a , x );
}
float angle ( vec2 d ) {
return dot ( d , d ) > 0.0 ? atan ( d . y , d . x ) : 0.0;
}
vec3 mood ; float rim = 0.0 , slack = - 1.0 ; vec3 moodAt ( vec2 p ) {
vec3 q  = vec3 ( vnoise ( p * 0.030 , 71u ) , vnoise ( p * 0.026 , 72u ) , vnoise ( p * 0.034 , 73u ) ) * 2.0 - 1.0;
return clamp ( q * 1.5 , - 1.0 , 1.0 ) * 0.62;
}
float key_ ( float L ) {
return max ( 0.60 + ( L - 0.68 ) * ( L < 0.68 ? 1.35 : 1.12 ) , 0.20 + 0.12 * L );
}
vec3 dusk ( vec3 c ) {
return mix ( c , vec3 ( c . x * 0.52 , mix ( c . yz * 0.55 , C_shadow . yz , 0.35 ) ) , uNight );
}
const vec3 EMERALD = vec3 ( 0.470 , - 0.090 , 0.036 ) , SPRING = vec3 ( 0.765 , - 0.052 , 0.128 ) , EARTH = vec3 ( 0.420 , 0.040 , 0.044 ) , OCHRE = vec3 ( 0.690 , 0.014 , 0.104 ) ; vec3 broken ( vec3 c , vec3 amt , vec4 r ) {
bool k1_ = uMode == 1;
amt . yz = pick_( k1_ , amt . yz * ( vec2 ( 0.5 , 0.75 ) ) , amt . yz );
vec3 q  = mood + vec3 ( even ( r . x ) , even ( r . z ) , even ( r . y ) ) * 0.50;
float C  = length ( c . yz );
float k  = max ( C + q . y * amt . y , 0.0 ) / max ( C , 1e-3 );
c = hueShift ( c , q . z * amt . z , min ( k , 3.0 ) );
c . x += q . x * amt . x;
return c;
}
vec3 shine ( vec3 c , float L , float k ) {
float s  = clamp ( - L * 0.95 , 0.0 , 1.0 );
float l  = clamp ( L * 3.0 , 0.0 , 1.0 );
return c + k * vec3 ( 0.05 * l - 0.15 * s , 0.0 , 0.022 * l - 0.052 * s );
}
vec2 windAt ( vec2 q , float sky ) {
float h  = clamp ( q . y / max ( uHorizon , 220.0 ) , - 0.6 , 1.1 );
vec2 k  = mix ( vec2 ( 0.0023 , 0.0054 ) , vec2 ( 0.0024 , 0.0100 ) , fract ( sky * 0.618 ) );
return vec2 ( q . x + uTime * 1.6 , q . y ) * k * ( 1.0 + 1.1 * h * abs ( h ) ) + 0.5 * vec2 ( vnoise ( q * 0.007 , 21u ) , vnoise ( q * 0.007 , 22u ) ) + vec2 ( sky , 1.7 );
}
float heap ( vec2 q , float n , float want , float sky ) {
return n + 0.09 * ( vnoise ( q * vec2 ( 0.016 , 0.034 ) + sky , 26u ) - 0.5 ) + 0.20 * ( min ( want , 0.5 ) - 0.5 ) + 0.09 * uStorm;
}
vec3 cloudsOf ( vec2 q , vec3 c , float want , float sky ) {
bool live_ = true;
vec3 back_ = vec3(0);
float h  = clamp ( q . y / max ( uHorizon , 220.0 ) , - 0.6 , 1.1 );
float n  = 0.0;
float m  = 0.0;
vec2 r  = vec2 ( q . x * 0.90 - q . y * 0.42 + uTime * 1.2 , q . y * 0.90 + q . x * 0.36 );
vec4 eve  = fract ( sky * vec4 ( 0.6180 , 1.3247 , 2.2361 , 0.7549 ) + vec4 ( 0.0 , 0.35 , 0.70 , 0.15 ) );
vec2 w  = pick_( uMode == 1 , vec2 ( r . x * 0.0030 , r . y * 0.0115 ) + sky , pick_( uMode == 2 , vec2 ( q . x * 0.0026 + q . y * 0.004 + uTime * 0.002 , q . y * mix ( 0.012 , 0.022 , eve . w ) - q . x * mix ( - 0.0010 , 0.0046 , eve . z ) ) + sky , windAt ( q , sky ) ) );
for ( int i = uMode == 0 ? 0 : 1 ; i < 2 ; i ++ ) {
float v  = fbm ( w + ( i == 0 ? vec2 ( 0.07 , - 0.11 ) : vec2 ( 0.0 ) ) , 4 );
bool k1_ = i == 0;
m = pick_( k1_ , v , m );
bool k2_ = ! k1_;
n = pick_( k2_ , v , n );
}
bool k3_ = uMode == 1;
{
float low  = vnoise ( vec2 ( q . x * 0.0035 , q . y * 0.013 ) + 3.0 , 23u );
float top  = fall ( 0.46 , 0.16 , h + 0.34 * ( low - 0.5 ) );
float teal  = vnoise ( q * vec2 ( 0.0038 , 0.0072 ) + 17.0 , 27u );
vec3 fog  = mix ( mix ( C_skyLow , C_waterLight , 0.40 ) , C_foliage + vec3 ( 0.13 , 0.0 , 0.0 ) , 0.50 * smoothstep ( 0.42 , 0.68 , teal ) );
fog += vec3 ( 0.016 * even ( teal ) , 0.0 , - 0.014 * fall ( 0.55 , 0.3 , teal ) );
c = pick_( k3_ , mix ( fog , c , top ) , c );
c = pick_( k3_ , mix ( c , C_cloud + vec3 ( 0.0 , 0.010 , 0.008 ) , smoothstep ( 0.42 , 0.66 , n ) * ( 0.14 + 0.86 * top ) * 0.85 ) , c );
c = pick_( k3_ , mix ( c , C_cloudShade , 0.55 * fall ( 0.54 , 0.40 , n ) * fall ( 1.0 , 0.2 , h ) ) , c );
back_ = pick_( k3_ && live_ , mix ( c , C_hillFar , 0.75 * smoothstep ( 0.50 , 0.95 , h + 0.30 * ( low - 0.5 ) ) ) , back_ );
live_ = live_ && ! ( k3_ && live_ );
}
bool k4_ = uMode == 2;
{
float side  = clamp ( mix ( 0.40 , 0.66 , eve . z ) + ( q . x - 500.0 ) * mix ( 0.0001 , 0.0012 , eve . x ) * ( uKey . x < 0.0 ? - 1.0 : 1.0 ) + mix ( - 0.70 , 0.95 , eve . y ) * ( h - 0.5 ) , 0.0 , 1.0 );
vec3 hot  = mix ( C_skyHigh , C_skyLow , smoothstep ( 0.25 , 0.95 , h + 0.4 * ( n - 0.5 ) ) );
float rose  = smoothstep ( 0.45 , 0.80 , eve . w );
float low  = fall ( 0.22 , 0.02 , eve . w );
hot = mix ( hot , C_petal + vec3 ( - 0.05 , 0.048 , 0.020 ) , 0.72 * rose );
hot = mix ( hot , C_skyLow + vec3 ( - 0.03 , 0.035 , 0.025 ) , 0.45 * low * h );
c = pick_( k4_ , mix ( c , hot , 0.6 + 0.2 * rose ) , c );
float dusk  = side + 0.75 * ( n - 0.5 );
c = pick_( k4_ , mix ( c , mix ( C_petal , C_cloud , 0.25 ) + vec3 ( - 0.05 , 0.0 , 0.0 ) , 0.55 * fall ( 0.66 , 0.48 , dusk ) * smoothstep ( 0.1 , 0.8 , h ) ) , c );
c = pick_( k4_ , mix ( c , mix ( mix ( C_cloudShade , C_shadow + vec3 ( 0.13 , 0.0 , 0.0 ) , 0.30 * ( 1.0 - h ) ) , vec3 ( 0.68 , - 0.026 , - 0.022 ) , 0.62 * fall ( 0.42 , 0.24 , abs ( eve . z - 0.40 ) + 0.2 * h ) ) + vec3 ( 0.02 * h , 0.012 * h , 0.0 ) , 0.90 * fall ( 0.54 , 0.24 , dusk ) ) , c );
c = pick_( k4_ , mix ( c , C_cloud , 0.65 * smoothstep ( 0.56 , 0.68 , n ) * smoothstep ( 0.15 , 0.6 , side ) ) , c );
back_ = pick_( k4_ && live_ , mix ( c , C_sun , 0.35 * smoothstep ( 0.62 , 1.0 , side ) * smoothstep ( 0.35 , 0.6 , n ) * h ) , back_ );
live_ = live_ && ! ( k4_ && live_ );
}
float deep  = heap ( q , n , want , sky );
float n2  = m - n;
float bank  = smoothstep ( 0.49 , 0.60 , deep ) * step ( 0.01 , want );
vec3 body  = mix ( C_cloud , mix ( C_cloudShade , C_petalAlt , 0.22 ) + vec3 ( - 0.035 , 0.0 , 0.0 ) , clamp ( 0.05 + ( n2 + 0.015 ) * 12.0 + 0.55 * smoothstep ( 0.60 , 0.76 , deep ) , 0.0 , 1.0 ) );
body = mix ( body , C_petal , ( 1.0 - uStorm ) * 0.30 * smoothstep ( 0.45 , 0.62 , vnoise ( q * 0.011 , 25u ) ) * smoothstep ( 0.1 , 0.9 , h ) );
body = mix ( body , C_shadow + vec3 ( 0.10 + 0.90 * n2 , 0.0 , 0.006 ) , 0.72 * uStorm );
back_ = pick_( live_ , mix ( c , body , bank * mix ( 1.0 , 0.72 , smoothstep ( 0.5 , 1.0 , h ) ) ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
vec3 clouds ( vec2 q , vec3 c , float want ) {
vec3 a  = c;
for ( int i = uTurn < 1.0 ? 0 : 1 ; i < 2 ; i ++ ) {
vec3 b  = cloudsOf ( q , c , want , i == 0 ? uSky . x : uSky . y );
a = i == 0 || uTurn >= 1.0 ? b : mix ( a , b , uTurn );
}
return a;
}
vec3 glow ( vec2 q , vec3 c ) {
for ( int i = 0 ; i < uLightCount ; i ++ ) {
vec4 l  = uLights [ i ];
bool k1_ = l . w > 1.5;
if ( k1_ ) continue;
float d  = distance ( q , l . xy );
float R  = l . z * 1.25 + 55.0;
float g  = exp ( - d * d / ( 2.0 * R * R ) );
bool k2_ = uMode == 1 && l . w < 0.5;
{
R = pick_( k2_ , l . z * 1.25 + 38.0 , R );
g = pick_( k2_ , exp ( - d * d / ( 2.0 * R * R ) ) , g );
c = pick_( k2_ , mix ( c , mix ( C_skyLow , C_foliage + vec3 ( 0.14 , 0.0 , 0.0 ) , 0.25 ) , 0.85 * g ) , c );
if ( k2_ ) continue;
}
c = mix ( c , l . w < 0.5 ? C_sunGlow : C_moonGlow , 0.78 * g );
c . x += 0.03 * g;
}
return c;
}
vec3 skyAt ( vec2 q , vec3 c ) {
return glow ( q , clouds ( q , c , uCloudy ) );
}
vec3 beyond ( vec2 q , vec3 sky ) {
float up  = - q . y - 40.0;
float crown  = 120.0 + 420.0 * pow ( max ( vnoise ( vec2 ( q . x * 0.0052 + 1.3 , 3.0 ) , 41u ) , 0.0 ) , 1.5 ) + 90.0 * vnoise ( vec2 ( q . x * 0.021 , 1.0 ) , 42u );
sky . x -= 0.045 * fall ( 420.0 , 60.0 , up );
vec3 leaf  = mix ( C_foliageDark , C_foliage , vnoise ( q * vec2 ( 0.030 , 0.006 ) , 44u ) );
leaf = mix ( leaf , C_petalAlt + vec3 ( - 0.12 , 0.0 , 0.0 ) , 0.35 * smoothstep ( 0.5 , 0.75 , vnoise ( q * vec2 ( 0.012 , 0.007 ) , 45u ) ) );
leaf = mix ( leaf , C_foliageLight , 0.62 * smoothstep ( 0.58 , 0.74 , vnoise ( q * vec2 ( 0.042 , 0.005 ) + 2.0 , 50u ) ) * fall ( 700.0 , 200.0 , up ) );
leaf . yz *= 1.25;
return mix ( leaf , sky , smoothstep ( crown - 150.0 , crown + 130.0 , up + 60.0 * even ( vnoise ( q * vec2 ( 0.05 , 0.012 ) , 46u ) ) ) );
}
vec3 seen ( vec2 q , float lod , bool clear ) {
bool live_ = true;
vec3 back_ = vec3(0);
bool above  = q . y < 0.0 && ! clear;
bool pond  = above && uPlace == 2;
vec3 c  = pick_( clear , mix ( C_skyHigh , C_skyLow , clamp ( q . y / max ( uHorizon , 1.0 ) , 0.0 , 1.0 ) ) , pick_( above , C_skyHigh , colourAt ( q , lod ) ) );
bool k1_ = and_( and_( ! clear , ! above ) , matAt ( q ) != 1 );
back_ = pick_( k1_ && live_ , c , back_ );
live_ = live_ && ! ( k1_ && live_ );
bool k2_ = pond;
c = pick_( k2_ , mix ( mix ( C_water , C_skyHigh , 0.45 ) , C_waterLight , 0.05 + 0.40 * smoothstep ( 80.0 , 420.0 , - q . y - 40.0 ) * vnoise ( q * 0.004 , 43u ) ) , c );
c = clouds ( pond ? vec2 ( q . x * 0.9 , q . y * 0.55 + 260.0 ) : q , c , pond ? 0.42 : uCloudy );
back_ = pick_( live_ , pick_( pond , beyond ( q , c ) , glow ( q , c ) ) , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
const float TALL = 0.72 ; float barThick ( float y ) {
return 5.0 + 8.0 * clamp ( ( y - 300.0 ) / 500.0 , 0.0 , 1.0 );
}
float barOf ( float y ) {
return y < 300.0 ? ( y - 300.0 ) / 5.0 : 62.5 * log ( 1.0 + 0.0032 * max ( y - 300.0 , 0.0 ) );
}
float barAt ( float k ) {
return k < 0.0 ? 300.0 + 5.0 * k : 300.0 + ( exp ( k / 62.5 ) - 1.0 ) / 0.0032;
}
vec2 bankAt ( vec2 p ) {
return texelFetch ( uMirror , ivec2 ( clamp ( p / BOARD , 0.0 , 0.999 ) * vec2 ( textureSize ( uMirror , 0 ) ) ) , 0 ) . rg;
}
float shore ( vec2 p ) {
for ( int i = 0 ; i < TIMES ( 4 ) ; i ++ ) {
vec2 m  = bankAt ( p + vec2 ( 0.0 , i == 0 ? 0.0 : i == 1 ? 5.0 : i == 2 ? - 5.0 : - 11.0 ) );
bool k1_ = m . y > 0.5;
if ( k1_ ) return min ( m . x , p . y );
}
return p . y - 1.0;
}
vec2 mirrored ( vec2 p , float y0 ) {
float d  = p . y - y0;
float k  = floor ( barOf ( p . y ) );
float t  = uTime * 0.35;
float sway  = ( hash2 ( ivec2 ( int ( k ) , 5 ) , 77u ) - 0.5 + 0.18 * sin ( t + k * 1.9 ) ) * min ( 17.0 , 3.0 + 0.055 * d );
return vec2 ( p . x + sway , y0 - d / TALL );
}
bool solid ( vec2 q ) {
bool live_ = true;
bool back_ = bool(0);
bool k1_ = q . y < 1.0;
back_ = pick_( k1_ && live_ , false , back_ );
live_ = live_ && ! ( k1_ && live_ );
int m  = matAt ( q );
back_ = pick_( live_ , m > 4 || m == 0 , back_ );
live_ = live_ && ! ( live_ );
return back_;
}
uniform vec4 uHang [ 16 ] ; uniform int uHangs ; bool hangs ( vec2 q , float shore ) {
for ( int i = 0 ; i < uHangs ; i ++ ) {
vec4 b  = uHang [ i ];
bool k1_ = q . x > b . x && q . x < b . y && q . y > b . z && ( b . w < 0.0 ? q . y < - b . w : shore < b . w );
if ( k1_ ) return true;
}
return false;
}
float along ( vec2 q , float dir , float len , int part ) {
float r  = 0.0;
for ( int i = 1 ; i <= TIMES ( 5 ) ; i ++ ) {
float s  = len * float ( i ) / 5.0;
bool k1_ = partAt ( q + vec2 ( dir * s , 0.0 ) ) != part;
if ( k1_ ) break;
r = s;
}
return r;
}
uniform vec4 uFace [ 12 ] ; uniform int uFaces , uWetSun ; vec4 headAt ( vec2 p ) {
vec4 h  = uFace [ 0 ];
for ( int i = 1 ; i < uFaces ; i ++ ) {
bool k1_ = distance ( p , uFace [ i * 3 ] . xy ) < distance ( p , h . xy );
h = pick_( k1_ , uFace [ i * 3 ] , h );
}
return h;
}
float brushFor ( vec4 h ) {
return clamp ( h . z / 150.0 , 0.65 , 1.75 );
}
void stayIn ( inout Touch t , int part , float slack ) {
vec2 d  = vec2 ( cos ( t . ang ) , sin ( t . ang ) );
float h  = t . len * 0.5;
float a  = h;
float b  = h;
for ( int i = 1 ; i <= TIMES ( 4 ) ; i ++ ) {
float s  = h * float ( i ) / 4.0;
bool k1_ = partAt ( t . p + d * s ) != part;
{
a = pick_( k1_ , h * ( float ( i ) - 0.6 ) / 4.0 , a );
if ( k1_ ) break;
}
}
for ( int i = 1 ; i <= TIMES ( 4 ) ; i ++ ) {
float s  = h * float ( i ) / 4.0;
bool k2_ = partAt ( t . p - d * s ) != part;
{
b = pick_( k2_ , h * ( float ( i ) - 0.6 ) / 4.0 , b );
if ( k2_ ) break;
}
}
a = min ( a + slack , h );
b = min ( b + slack , h );
t . p += d * ( a - b ) * 0.5;
t . len = max ( a + b , t . wid * 0.9 );
}
void alongRim ( inout Touch t , Field f , float reach , float r ) {
bool live_ = true;
vec2 o  = vec2 ( 0.0 );
for ( int i = 0 ; i < TIMES ( 8 ) ; i ++ ) {
float a  = float ( i ) * 0.7854;
vec2 d  = vec2 ( cos ( a ) , sin ( a ) );
bool k1_ = partAt ( f . p + d * reach ) != f . part;
o = pick_( k1_ , o + ( d ) , o );
}
float l  = length ( o );
bool k2_ = or_( l < 0.6 , vnoise ( f . p * 0.021 + 5.0 , 59u ) > 0.70 );
live_ = live_ && ! k2_;
bool k3_ = live_;
float a  = atan ( o . x , - o . y );
t . ang = pick_( k3_ , a + even ( r ) * 0.16 , t . ang );
t . bend = pick_( k3_ , t . bend * ( 0.5 ) , t . bend );
t . wid = pick_( k3_ , t . wid * ( 0.85 ) , t . wid );
t . len = pick_( k3_ , t . len * ( 0.9 ) , t . len );
bool k4_ = k3_ && ( reach > 8.5 );
t . p = pick_( k4_ , t . p - ( o / l * t . wid * 0.30 ) , t . p );
}
void water ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool sea  = uPlace == 1;
bool open  = uPlace == 2;
float y0  = shore ( f . p );
float d  = f . p . y - y0;
float top  = open ? - 260.0 : uHorizon;
float near  = clamp ( ( f . p . y - top ) / max ( 800.0 - top , 1.0 ) , 0.0 , 1.0 );
float size  = mix ( 0.45 , 1.15 , near );
float k  = floor ( barOf ( f . p . y ) );
float T  = barThick ( f . p . y );
vec2 q  = mirrored ( f . p , y0 );
bool high  = and_( and_( ! open , solid ( q ) ) , hangs ( q , y0 ) );
bool k1_ = and_( open , ! solid ( q ) );
{
y0 = pick_( k1_ , - 60.0 , y0 );
d = pick_( k1_ , f . p . y - y0 , d );
q = pick_( k1_ , mirrored ( f . p , y0 ) , q );
}
bool thing  = solid ( q ) && ! high;
float whole  = 1.0;
bool k2_ = sea || open;
{
bool k3_ = k2_ && ( thing );
{
whole = pick_( k3_ , 0.0 , whole );
if ( k3_ ) for ( int i = 0 ; i < TIMES ( 3 ) ; i ++ ) {
bool k4_ = solid ( q - vec2 ( 0.0 , i == 0 ? 13.0 : i == 1 ? 28.0 : 50.0 ) );
whole = pick_( k4_ , whole + ( i == 0 ? 0.40 : i == 1 ? 0.35 : 0.25 ) , whole );
}
}
bool k5_ = k2_ && ! k3_;
bool k6_ = k5_ && ( uPass == 1 && ! high && d > 14.0 && r2 . w < 0.20 );
{
vec2 up  = q + vec2 ( 0.0 , 6.0 + 24.0 * r1 . w );
bool k7_ = and_( k6_ , and_( up . y < y0 - 4.0 , solid ( up ) ) );
{
q = pick_( k7_ , up , q );
thing = pick_( k7_ , true , thing );
whole = pick_( k7_ , 0.0 , whole );
}
}
}
bool bars  = ( sea || open ) && thing;
bool dark  = r1 . w < ( sea ? 0.42 : 0.24 );
bool twice  = uPass == 0 ? bars && uMode == 1 && d > 7.0 : uPass == 1 ? bars : uPass == 2 && uMode != 1 && ! dark;
vec3 sky  = vec3 ( 0.0 );
vec3 air  = sky;
for ( int i = 0 ; i < ( twice ? 2 : 1 ) ; i ++ ) {
vec3 v  = seen ( i == 0 ? q : vec2 ( q . x , uPass == 2 ? min ( q . y , 0.0 ) - 160.0 * r1 . w : - 30.0 ) , i > 0 ? 3.0 : uPass == 1 && bars ? 1.0 : 2.0 , i == 0 && high );
bool k8_ = i == 0;
sky = pick_( k8_ , v , sky );
bool k9_ = ! k8_;
air = pick_( k9_ , v , air );
}
vec3 own  = mix ( C_waterLight , mix ( C_water , C_waterDeep , smoothstep ( 0.40 , 1.0 , near ) ) , smoothstep ( - 0.1 , 0.45 , near ) );
float drift  = lucky ( f . p * vec2 ( 0.0065 , 0.012 ) , 62u );
float drift2  = lucky ( f . p * vec2 ( 0.005 , 0.010 ) + 7.0 , 63u );
bool k10_ = ! open;
{
own = pick_( k10_ , mix ( own , C_shadow + vec3 ( 0.12 , 0.012 , 0.0 ) , 0.42 * smoothstep ( 0.52 , 0.80 , drift ) ) , own );
own = pick_( k10_ , mix ( own , mix ( C_foliage , C_waterDeep , 0.5 ) , 0.45 * fall ( 0.50 , 0.22 , drift2 ) * ( sea ? 0.4 : 1.0 ) ) , own );
}
bool k11_ = uMode == 1;
{
own = pick_( k11_ , mix ( mix ( C_water , C_waterLight , 0.35 + 0.65 * drift ) , C_waterDeep , 0.30 * smoothstep ( 0.3 , 1.0 , near ) ) , own );
own = pick_( k11_ , mix ( own , mix ( C_waterDeep , C_hillFar , 0.50 ) , 0.85 * fall ( 0.42 , 0.02 , near ) ) , own );
}
own . yz *= 1.18;
bool k12_ = uMode == 0 && ! open;
own . x = pick_( k12_ , own . x - ( ( 1.0 - uNight ) * ( 0.045 + ( sea ? 0.100 : 0.070 ) * smoothstep ( 0.05 , 0.70 , near ) ) ) , own . x );
bool k13_ = open;
{
float hang_  = vnoise ( vec2 ( f . p . x * 0.0062 + 0.15 * drift , f . p . y * 0.0030 ) + 11.0 , 66u );
float blue  = smoothstep ( 0.42 , 0.72 , hang_ );
float green  = fall ( 0.50 , 0.22 , hang_ + 0.25 * ( drift2 - 0.5 ) );
own = pick_( k13_ , hueShift ( own , 0.23 + 0.20 * blue - 0.66 * green , 1.02 - 0.16 * green ) , own );
own . x = pick_( k13_ , own . x - ( 0.040 + 0.024 * green - 0.012 * blue ) , own . x );
own = pick_( k13_ , mix ( own , C_petalAlt + vec3 ( - 0.14 , 0.0 , 0.0 ) , 0.34 * smoothstep ( 0.60 , 0.82 , drift ) ) , own );
vec2 m  = ( f . p - vec2 ( 430.0 , 330.0 ) ) / vec2 ( 620.0 , 520.0 );
float r  = dot ( m , m );
own . x = pick_( k13_ , own . x + ( 0.055 * exp ( - r * 3.0 ) - 0.05 * smoothstep ( 0.4 , 1.3 , r ) ) , own . x );
}
float leafy  = pick_( thing , 1.0 , pick_( open , fall ( 0.05 , - 0.05 , distance ( sky , C_foliageDark ) - distance ( sky , C_skyHigh ) ) , 0.0 ) );
bool upright  = ! sea && ! bars && leafy > 0.5 && d > 5.0;
vec3 c  = mix ( sky , own , ( thing ? 0.12 : open ? mix ( 0.62 , 0.46 , leafy ) : 0.42 ) + 0.18 * near );
bool k14_ = uMode == 1;
c = pick_( k14_ , mix ( c , mix ( C_hillFar , C_waterDeep , 0.22 ) , 0.80 * exp ( - d / 55.0 ) ) , c );
t . height = 0.45;
float gap  = vnoise ( vec2 ( f . p . x * 0.0055 + k * 3.7 , k * 5.3 ) , 64u );
float across  = smoothstep ( 0.60 , 0.72 , gap + 0.10 * smoothstep ( 20.0 , 320.0 , d ) );
bool k15_ = uPass == 0;
{
bool k16_ = k15_ && ( bars && d > 7.0 );
c = pick_( k16_ , pick_( uMode == 1 , mix ( air , own , 0.60 ) , mix ( c , own , 0.40 + 0.35 * smoothstep ( 10.0 , 190.0 , d ) ) ) , c );
c = pick_( k15_ , broken ( c + vec3 ( - 0.035 , 0.0 , 0.0 ) , vec3 ( 0.035 , 0.014 , 0.16 ) , r1 ) , c );
t . lab = pick_( k15_ , c , t . lab );
t . lab2 = pick_( k15_ , c + vec3 ( 0.030 , 0.0 , 0.0 ) , t . lab2 );
t . alpha = pick_( k15_ , 0.95 , t . alpha );
bool k17_ = k15_ && ( upright );
{
t . ang = pick_( k17_ , 1.5708 + even ( r2 . x ) * 0.14 , t . ang );
t . len = pick_( k17_ , 34.0 + 40.0 * size , t . len );
t . wid = pick_( k17_ , 17.0 + 9.0 * size , t . wid );
}
bool k18_ = k15_ && ! k17_;
{
t . ang = pick_( k18_ , even ( r2 . x ) * 0.16 , t . ang );
t . len = pick_( k18_ , 50.0 + 45.0 * size , t . len );
t . wid = pick_( k18_ , 15.0 + 10.0 * size , t . wid );
}
t . bend = pick_( k15_ , even ( r2 . y ) * 0.16 , t . bend );
t . brush = pick_( k15_ , pick ( SCRUB , r1 . w ) , t . brush );
t . dry = pick_( k15_ , 0.35 , t . dry );
t . height = pick_( k15_ , 0.25 , t . height );
live_ = live_ && ! k15_;
bool k19_ = k15_ && live_;
}
bool k20_ = live_;
bool k21_ = k20_ && ( uPass == 1 );
{
bool k22_ = k21_ && ( bars );
{
bool fog  = uMode == 1;
vec3 image  = sky;
float white  = pick_( fog , 0.0 , smoothstep ( 0.66 , 0.80 , image . x ) );
float cover  = pick_( fog , mix ( 0.97 , 0.26 , smoothstep ( 5.0 , 130.0 , d ) ) , mix ( mix ( 0.96 , 0.18 , smoothstep ( 6.0 , 230.0 , d ) ) , mix ( 0.95 , 0.58 , smoothstep ( 30.0 , 320.0 , d ) ) , white ) );
float cut  = fog ? 78.0 : 104.0 * mix ( 0.45 , 1.0 , whole );
float fat  = mix ( fog ? 0.60 : 0.66 , fog ? 1.55 : 1.40 , hash2 ( ivec2 ( int ( k ) , 9 ) , 93u ) );
bool on  = hash2 ( ivec2 ( int ( k ) , int ( floor ( f . p . x / cut + hash2 ( ivec2 ( int ( k ) , 3 ) , 92u ) ) ) ) , 90u ) < ( whole > 0.0 ? cover * mix ( fog ? 0.75 : 0.50 , 1.0 , whole ) : 0.80 );
bool k23_ = k22_ && ( on );
{
c = pick_( k23_ , image , c );
c . x = pick_( k23_ , c . x - ( 0.035 + ( pick_( fog , 0.0 , 0.09 * smoothstep ( 0.62 , 0.90 , c . x ) * ( 1.0 - 0.75 * white ) ) ) ) , c . x );
c . yz = pick_( k23_ , c . yz * ( uMode == 1 ? 0.88 : open ? 1.15 : 1.0 ) , c . yz );
c = pick_( k23_ , mix ( c , own , ( ( open || fog ? 0.22 : 0.26 ) + 0.3 * smoothstep ( 0.0 , fog || open ? 260.0 : 190.0 , d ) + ( fog ? 0.0 : 0.12 * ( 1.0 - whole ) ) ) * ( 1.0 - 0.62 * white ) ) , c );
bool k24_ = k23_ && ( ! fog && r1 . x < 0.24 );
c = pick_( k24_ , mix ( c , C_shadow , 0.42 - 0.22 * white ) , c );
c = pick_( k23_ , broken ( c , fog ? vec3 ( 0.035 , 0.012 , 0.10 ) : vec3 ( 0.055 , 0.018 , 0.20 ) , r1 ) , c );
t . p . y = pick_( k23_ , barAt ( k + 0.5 ) + even ( r0 . x ) * 0.16 * T , t . p . y );
t . wid = pick_( k23_ , T * fat * mix ( 0.75 , 1.15 , r0 . w ) , t . wid );
t . len = pick_( k23_ , mix ( 26.0 , 62.0 , r0 . z ) * ( 0.5 + 0.5 * size ) , t . len );
int part  = partAt ( q );
float a  = along ( q , 1.0 , t . len * 0.5 , part );
float b  = along ( q , - 1.0 , t . len * 0.5 , part );
t . p . x = pick_( k23_ , t . p . x + ( ( a - b ) * 0.5 ) , t . p . x );
float run  = a + b;
bool k25_ = k23_ && ( run < 14.0 && r2 . x > run / 14.0 );
{
t . alpha = pick_( k25_ , 0.0 , t . alpha );
live_ = live_ && ! k25_;
bool k26_ = k25_ && live_;
}
bool k27_ = k23_ && live_;
t . len = pick_( k27_ , max ( run , 13.0 * size ) , t . len );
bool k28_ = k27_ && ( ! fog );
{
t . len = pick_( k28_ , t . len * ( mix ( 0.74 , 1.10 , r1 . z ) ) , t . len );
t . p . x = pick_( k28_ , t . p . x + ( even ( r2 . z ) * 7.0 * size ) , t . p . x );
}
bool k29_ = k27_ && ( run < 20.0 );
{
t . wid = pick_( k29_ , t . wid * ( 0.8 ) , t . wid );
t . p . y = pick_( k29_ , t . p . y + ( even ( r0 . y ) * 0.3 * T ) , t . p . y );
}
t . ang = pick_( k27_ , even ( r2 . y ) * ( run < 20.0 ? 0.16 : 0.05 ) + 0.07 * even ( r2 . z ) , t . ang );
t . bend = pick_( k27_ , pick_( fog , 0.0 , 0.30 * even ( r0 . y ) ) , t . bend );
t . brush = pick_( k27_ , pick ( run < 20.0 || r1 . y < 0.75 ? TOUCH : fog ? SLAB : COMMA , r1 . w ) , t . brush );
t . dry = pick_( k27_ , 0.45 , t . dry );
t . lab = pick_( k27_ , c , t . lab );
t . lab2 = pick_( k27_ , c + vec3 ( 0.03 , 0.0 , 0.01 ) , t . lab2 );
t . height = pick_( k27_ , 0.8 , t . height );
live_ = live_ && ! k27_;
bool k30_ = k27_ && live_;
}
bool k31_ = k22_ && live_;
c = pick_( k31_ , mix ( air , own , 0.5 ) , c );
}
bool k32_ = k21_ && live_;
bool k33_ = k32_ && ( upright );
{
c . x = pick_( k33_ , c . x - ( 0.02 ) , c . x );
c . yz = pick_( k33_ , c . yz * ( 1.14 ) , c . yz );
mood = pick_( k33_ , moodAt ( f . p * vec2 ( 1.6 , 0.35 ) ) , mood );
c = pick_( k33_ , broken ( c , vec3 ( 0.075 , 0.018 , 0.24 ) , r1 ) , c );
t . ang = pick_( k33_ , 1.5708 + even ( r2 . y ) * 0.12 , t . ang );
t . bend = pick_( k33_ , even ( r2 . z ) * 0.12 , t . bend );
t . len = pick_( k33_ , mix ( 18.0 , 52.0 , r0 . z ) * size , t . len );
t . wid = pick_( k33_ , mix ( 4.5 , 10.0 , r0 . w ) * size , t . wid );
t . brush = pick_( k33_ , pick ( r1 . w < 0.45 ? TOUCH : r1 . w < 0.8 ? DRAG : SCRUB , r2 . w ) , t . brush );
t . dry = pick_( k33_ , 0.62 , t . dry );
t . lab2 = pick_( k33_ , c + vec3 ( 0.05 * even ( r2 . w ) , 0.0 , 0.012 ) , t . lab2 );
}
bool k34_ = k32_ && ! k33_;
{
bool k35_ = k34_ && ( r2 . x > 0.72 );
{
t . alpha = pick_( k35_ , 0.0 , t . alpha );
live_ = live_ && ! k35_;
bool k36_ = k35_ && live_;
}
bool k37_ = k34_ && live_;
c = pick_( k37_ , broken ( c , vec3 ( 0.040 , 0.012 , 0.14 ) , r1 ) , c );
t . ang = pick_( k37_ , even ( r2 . y ) * 0.13 + 0.12 * even ( drift ) , t . ang );
t . bend = pick_( k37_ , even ( r2 . z ) * 0.18 , t . bend );
t . len = pick_( k37_ , mix ( 24.0 , 62.0 , r0 . z ) * size , t . len );
t . wid = pick_( k37_ , mix ( 6.0 , 12.5 , r0 . w ) * size , t . wid );
t . brush = pick_( k37_ , pick ( r1 . w < 0.6 ? SCRUB : TOUCH , r2 . w ) , t . brush );
t . dry = pick_( k37_ , 0.58 , t . dry );
t . alpha = pick_( k37_ , 0.85 , t . alpha );
t . lab2 = pick_( k37_ , c + vec3 ( 0.03 * even ( r2 . w ) , 0.0 , 0.006 ) , t . lab2 );
}
bool k38_ = k32_ && live_;
t . lab = pick_( k38_ , c , t . lab );
live_ = live_ && ! k38_;
bool k39_ = k38_ && live_;
}
bool k40_ = k20_ && live_;
float life  = fract ( uTime / ( 9.0 + 5.0 * r2 . w ) + r1 . y * 7.0 );
t . p . x = pick_( k40_ , t . p . x + ( ( life - 0.5 ) * ( 3.0 + 5.0 * size ) ) , t . p . x );
t . alpha = pick_( k40_ , smoothstep ( 0.0 , 0.2 , life ) * fall ( 1.0 , 0.8 , life ) , t . alpha );
t . len = pick_( k40_ , mix ( 12.0 , 40.0 , r0 . z * r0 . z ) * size , t . len );
t . wid = pick_( k40_ , mix ( 2.6 , 6.8 , r0 . w ) * size , t . wid );
t . ang = pick_( k40_ , even ( r2 . y ) * 0.10 , t . ang );
t . bend = pick_( k40_ , even ( r2 . z ) * 0.20 , t . bend );
bool k41_ = k40_ && ( uMode == 1 && uPass == 2 );
{
float mark  = hash2 ( ivec2 ( int ( f . p . x / 30.0 ) , int ( k ) ) , 91u );
float rows  = smoothstep ( 0.45 , 0.62 , vnoise ( vec2 ( f . p . x * 0.004 + k * 2.3 , k * 4.1 ) , 65u ) );
bool k42_ = and_( k41_ , r2 . x > ( 0.015 + 0.105 * rows ) * smoothstep ( 20.0 , 210.0 , d ) );
{
t . alpha = pick_( k42_ , 0.0 , t . alpha );
live_ = live_ && ! k42_;
bool k43_ = k42_ && live_;
}
bool k44_ = k41_ && live_;
c = pick_( k44_ , pick_( mark < 0.68 , mix ( C_waterDeep , own , 0.10 ) + vec3 ( - 0.045 + 0.04 * even ( r1 . x ) , 0.0 , 0.0 ) , mix ( c , C_skyLow , 0.5 ) + vec3 ( 0.05 , 0.0 , 0.0 ) ) , c );
t . len = pick_( k44_ , mix ( 20.0 , 46.0 , r0 . z ) * size , t . len );
t . wid = pick_( k44_ , mix ( 4.4 , 7.6 , r0 . w ) * size , t . wid );
t . ang = pick_( k44_ , even ( r2 . y ) * 0.13 , t . ang );
t . brush = pick_( k44_ , pick ( COMMA , r2 . w ) , t . brush );
t . dry = pick_( k44_ , 0.55 , t . dry );
t . height = pick_( k44_ , 0.9 , t . height );
t . lab = pick_( k44_ , c , t . lab );
t . lab2 = pick_( k44_ , c + vec3 ( 0.03 , 0.0 , 0.0 ) , t . lab2 );
live_ = live_ && ! k44_;
bool k45_ = k44_ && live_;
}
bool k46_ = k40_ && live_;
bool k47_ = k46_ && ( uPass == 2 );
{
bool k48_ = k47_ && ( r2 . x > ( sea ? 0.50 : mix ( open ? 0.05 : 0.10 , open ? 0.42 : 0.85 , across ) ) );
{
t . alpha = pick_( k48_ , 0.0 , t . alpha );
live_ = live_ && ! k48_;
bool k49_ = k48_ && live_;
}
bool k50_ = k47_ && live_;
vec3 s  = mix ( air , C_waterLight , 0.35 );
bool k51_ = k50_ && ( sea || open );
t . len = pick_( k51_ , t . len * ( 1.35 ) , t . len );
c = pick_( k50_ , dark ? mix ( c , C_waterDeep , 0.5 ) + vec3 ( - 0.02 , 0.0 , 0.0 ) : mix ( c , s , open ? 0.16 + 0.16 * across : 0.40 + 0.30 * across ) + vec3 ( 0.012 , 0.0 , 0.0 ) , c );
c = pick_( k50_ , broken ( c , vec3 ( 0.045 , 0.014 , 0.20 ) , r1 ) , c );
t . brush = pick_( k50_ , pick ( r1 . x < 0.5 ? TOUCH : r1 . x < 0.7 ? COMMA : DRAG , r2 . w ) , t . brush );
t . dry = pick_( k50_ , 0.72 , t . dry );
t . alpha = pick_( k50_ , t . alpha * ( 0.9 ) , t . alpha );
t . height = pick_( k50_ , 0.75 , t . height );
}
bool k52_ = k46_ && ! k47_;
{
bool k53_ = k52_ && ( uPass != 3 || r2 . x > ( 0.04 + 0.16 * across ) * ( uMode == 1 || open ? 0.3 : 1.0 ) );
{
t . alpha = pick_( k53_ , 0.0 , t . alpha );
live_ = live_ && ! k53_;
bool k54_ = k53_ && live_;
}
bool k55_ = k52_ && live_;
c = pick_( k55_ , mix ( c , C_waterLight , 0.6 ) + vec3 ( 0.05 , 0.0 , 0.004 ) , c );
c = pick_( k55_ , broken ( c , vec3 ( 0.04 , 0.01 , 0.2 ) , r1 ) , c );
t . brush = pick_( k55_ , pick ( DRAG , r2 . w ) , t . brush );
t . dry = pick_( k55_ , 0.95 , t . dry );
t . wid = pick_( k55_ , t . wid * ( 0.85 ) , t . wid );
t . height = pick_( k55_ , 1.0 , t . height );
}
bool k56_ = k46_ && live_;
if ( k56_ ) for ( int i = 0 ; i < uLightCount ; i ++ ) {
vec4 l  = uLights [ i ];
bool k57_ = l . w > 1.5 || uMode == 1 && l . w < 0.5;
if ( k57_ ) continue;
float w  = ( f . p . x - l . x ) / ( l . z * ( 0.7 + 0.9 * near ) + 8.0 );
float g  = exp ( - w * w ) * smoothstep ( 0.0 , 24.0 , d ) * ( 0.55 + 0.45 * near );
bool k58_ = r1 . y < g * 0.75;
{
c = pick_( k58_ , mix ( c , l . w < 0.5 ? C_sun : C_moon , 0.80 ) , c );
c . x = pick_( k58_ , c . x + ( 0.02 ) , c . x );
t . len = pick_( k58_ , t . len * ( 0.8 ) , t . len );
t . dry = pick_( k58_ , t . dry * ( 0.5 ) , t . dry );
t . height = pick_( k58_ , 1.2 , t . height );
}
}
t . lab = pick_( k56_ , c , t . lab );
t . lab2 = pick_( k56_ , c + vec3 ( 0.035 , 0.0 , 0.004 ) , t . lab2 );
}
vec2 slope ( vec2 p ) {
vec2 a  = vec2 ( 0.0 );
for ( int k = uTurn < 1.0 ? 0 : 1 ; k < 2 ; k ++ ) {
float sky  = k == 0 ? uSky . x : uSky . y;
vec2 b  = vec2 ( 0.0 );
for ( int i = 0 ; i < TIMES ( 4 ) ; i ++ ) {
float s  = i % 2 == 0 ? 11.0 : - 11.0;
vec2 q  = p + ( i < 2 ? vec2 ( s , 0.0 ) : vec2 ( 0.0 , s ) );
float v  = heap ( q , fbm ( windAt ( q , sky ) , 4 ) , uCloudy , sky );
bool k1_ = i % 2 == 1;
v = pick_( k1_ , - v , v );
bool k2_ = i < 2;
b . x = pick_( k2_ , b . x + ( v ) , b . x );
bool k3_ = ! k2_;
b . y = pick_( k3_ , b . y + ( v ) , b . y );
}
a = k == 0 || uTurn >= 1.0 ? b : mix ( a , b , uTurn );
}
return a;
}
void sky ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
float calm  = 1.0;
bool drawn  = f . mat == 2;
float L  = lit ( f . n ) + 0.8 * ( vnoise ( f . p * 0.022 , 24u ) - 0.5 );
vec3 c  = pick_( drawn , glow ( f . p , mix ( mix ( f . lab , C_cloud , 0.4 * smoothstep ( - 0.1 , 0.2 , L ) ) , C_cloudShade , 0.75 * fall ( - 0.02 , - 0.42 , L ) ) ) , skyAt ( f . p , f . lab ) );
float cloudy  = pick_( drawn , 1.0 , smoothstep ( 0.02 , 0.07 , distance ( c , f . lab ) ) );
float far  = smoothstep ( 0.35 , 1.0 , f . p . y / max ( uHorizon , 200.0 ) );
float size  = mix ( 1.0 , 0.55 , far );
float turn_  = vnoise ( f . p * ( uMode == 1 ? 0.006 : 0.009 ) , 31u );
t . ang = - ( uMode == 1 ? 0.30 + 0.35 * turn_ : 0.10 + 0.60 * turn_ ) * ( pick_( uMode == 1 , mix ( 1.0 , 0.10 , smoothstep ( 0.12 , 0.50 , f . p . y / max ( uHorizon , 200.0 ) ) ) , mix ( 1.0 , 0.35 , far ) ) ) + even ( r2 . x ) * 0.26;
t . bend = even ( r2 . y ) * mix ( 0.18 , 0.55 , cloudy );
bool k1_ = uMode == 0 && ! drawn && cloudy > 0.05;
{
vec2 g  = slope ( f . p );
float a  = t . ang + 0.35 * even ( r2 . x );
float b  = angle ( vec2 ( - g . y , g . x ) ) + 0.22 * even ( r2 . x ) + 0.5 * even ( vnoise ( f . p * 0.0125 + 3.0 , 30u ) );
vec2 d  = half_ ( mix ( dbl ( vec2 ( cos ( a ) , sin ( a ) ) ) , dbl ( vec2 ( cos ( b ) , sin ( b ) ) ) , 0.85 * cloudy * smoothstep ( 0.006 , 0.035 , length ( g ) ) * ( 1.0 - 0.55 * far ) ) );
t . ang = pick_( k1_ , atan ( d . y , d . x ) , t . ang );
calm = pick_( k1_ , smoothstep ( 0.03 , 0.24 , abs ( d . x ) ) , calm );
}
bool k2_ = uStorm > 0.0 && ! drawn && f . conf > 0.6;
t . ang = pick_( k2_ , atan ( f . dir . y , f . dir . x ) + even ( r2 . x ) * 0.14 , t . ang );
bool air  = uMode == 0 && ! drawn;
float high  = 1.0 - 0.65 * far;
bool k3_ = air;
{
float lake  = lucky ( f . p * vec2 ( 0.0060 , 0.0085 ) + 21.0 , 60u );
c = pick_( k3_ , c + ( ( 1.0 - cloudy ) * high * vec3 ( - 0.075 , 0.0 , - 0.020 ) * smoothstep ( 0.50 , 0.74 , lake ) ) , c );
}
c = broken ( c , air ? mix ( vec3 ( 0.075 , 0.024 , 0.17 ) , vec3 ( 0.062 , 0.016 , 0.14 ) , cloudy ) * mix ( 1.0 , 0.6 , far ) : mix ( vec3 ( 0.030 , 0.012 , 0.07 ) , vec3 ( 0.055 , 0.014 , 0.12 ) , cloudy ) , r1 );
bool cross_  = air && uPass > 0 && r2 . w < 0.34;
bool bare  = air && uPass > 0 && ! cross_ && cloudy < 0.5 && r1 . y > 0.90;
bool k4_ = air && uPass > 0 && ( cross_ || r1 . y > 0.90 );
calm = pick_( k4_ , calm * ( smoothstep ( 0.0 , 0.16 , abs ( cloudy - 0.5 ) ) ) , calm );
bool k5_ = cross_;
t . ang = pick_( k5_ , cloudy < 0.5 ? mix ( 0.18 , 0.80 , r0 . y ) * mix ( 0.3 , 1.0 , high ) : t . ang + ( r0 . x < 0.5 ? 1.0 : - 1.0 ) * mix ( 0.25 , 0.65 , r0 . y ) * high , t . ang );
bool k6_ = bare;
c = pick_( k6_ , mix ( c , C_cloud , 0.50 * high ) , c );
bool k7_ = air && uPass == 0;
c = pick_( k7_ , mix ( c , vec3 ( 0.80 , 0.004 , 0.032 ) , 0.40 * high ) , c );
bool k8_ = uPass == 0;
{
c . x = pick_( k8_ , c . x - ( 0.025 ) , c . x );
t . lab = pick_( k8_ , c , t . lab );
t . lab2 = pick_( k8_ , c + vec3 ( 0.03 , 0.0 , 0.004 ) , t . lab2 );
t . len = pick_( k8_ , 78.0 * mix ( 1.0 , 0.7 , far ) , t . len );
t . wid = pick_( k8_ , 24.0 * mix ( 1.0 , 0.7 , far ) , t . wid );
t . brush = pick_( k8_ , pick ( SCRUB , r1 . w ) , t . brush );
t . dry = pick_( k8_ , 0.45 , t . dry );
t . height = pick_( k8_ , 0.14 , t . height );
bool k9_ = k8_ && ( drawn );
{
t . len = pick_( k9_ , 44.0 , t . len );
t . wid = pick_( k9_ , 20.0 , t . wid );
slack = pick_( k9_ , 6.0 , slack );
}
live_ = live_ && ! k8_;
bool k10_ = k8_ && live_;
}
bool k11_ = live_;
float keep  = uPass == 1 ? ( drawn ? 0.62 : mix ( 0.44 , 0.62 , far ) ) : uPass == 2 ? 0.18 + 0.30 * cloudy : 0.04 + 0.14 * cloudy;
bool k12_ = k11_ && ( uMode == 1 );
keep = pick_( k12_ , keep * ( uPass == 1 ? 0.45 : 0.30 ) , keep );
bool k13_ = k11_ && ( uPass > 1 );
calm = pick_( k13_ , calm * ( smoothstep ( 0.0 , 0.05 , keep - r2 . z ) ) , calm );
bool k14_ = k11_ && ( r2 . z > keep || uPass > 3 || calm < 0.02 );
{
t . alpha = pick_( k14_ , 0.0 , t . alpha );
live_ = live_ && ! k14_;
bool k15_ = k14_ && live_;
}
bool k16_ = k11_ && live_;
c . x += uPass == 1 ? 0.0 : 0.03 * cloudy + 0.01;
t . len = pick_( k16_ , mix ( 30.0 , 72.0 , r0 . z ) * size , t . len );
t . wid = pick_( k16_ , mix ( 9.0 , 17.0 , r0 . w ) * size , t . wid );
bool k17_ = k16_ && ( uMode == 0 && uPass == 1 );
{
t . len = pick_( k17_ , t . len * ( mix ( 1.35 , 1.10 , cloudy ) ) , t . len );
t . wid = pick_( k17_ , t . wid * ( 1.25 ) , t . wid );
}
bool k18_ = k16_ && ( uPass > 1 );
{
t . len = pick_( k18_ , t . len * ( 0.80 ) , t . len );
t . wid = pick_( k18_ , t . wid * ( 0.72 ) , t . wid );
}
bool k19_ = k16_ && ( bare );
t . len = pick_( k19_ , t . len * ( 0.62 ) , t . len );
bool k20_ = k16_ && ( uMode == 0 && r1 . z < 0.96 );
{
float over  = max ( c . x - 0.868 + 0.02 * r1 . x , 0.0 );
c . x = pick_( k20_ , c . x - ( over ) , c . x );
c . yz = pick_( k20_ , c . yz * ( 1.0 - min ( 5.0 * over , 0.30 ) ) , c . yz );
}
t . lab = pick_( k16_ , c , t . lab );
t . lab2 = pick_( k16_ , c + vec3 ( uMode == 0 ? 0.012 : 0.025 , 0.002 , 0.006 ) , t . lab2 );
t . alpha = pick_( k16_ , 0.88 * calm , t . alpha );
t . brush = pick_( k16_ , pick ( uPass == 3 ? DRAG : r1 . w < 0.45 ? TOUCH : SCRUB , r2 . w ) , t . brush );
t . dry = pick_( k16_ , uPass == 3 ? 0.9 : 0.62 , t . dry );
t . height = pick_( k16_ , uMode == 2 ? mix ( 0.22 , 0.52 , cloudy ) : mix ( 0.16 , 0.42 , cloudy ) , t . height );
bool k21_ = k16_ && ( drawn );
{
t . len = pick_( k21_ , t . len * ( 0.8 ) , t . len );
slack = pick_( k21_ , r2 . y < 0.5 ? 4.0 : 14.0 , slack );
}
bool k22_ = k16_ && ( uMode == 1 && ! drawn );
{
float g  = r1 . w;
float much  = 0.50 * ( 1.0 - 0.45 * far );
float warm  = smoothstep ( - 0.004 , 0.030 , c . z );
c = pick_( k22_ , g < 0.20 ? mix ( c , mix ( C_petalAlt + vec3 ( 0.06 , - 0.02 , 0.0 ) , C_petal , warm ) , much ) : g < 0.38 ? mix ( c , C_foliage + vec3 ( 0.12 , 0.0 , 0.0 ) , much * 0.8 ) : g < 0.58 ? mix ( c , mix ( C_hillFar + vec3 ( - 0.03 , 0.0 , - 0.006 ) , C_skyHigh + vec3 ( - 0.02 , 0.0 , 0.0 ) , warm ) , much ) : g < 0.68 ? mix ( c , mix ( C_skyLow + vec3 ( 0.05 , 0.0 , 0.004 ) , C_cloud + vec3 ( 0.02 , 0.0 , 0.01 ) , warm ) , much ) : c , c );
c . x = pick_( k22_ , c . x + ( 0.050 * even ( r1 . x ) ) , c . x );
t . len = pick_( k22_ , t . len * ( uPass == 1 ? 2.1 : 1.6 ) , t . len );
t . wid = pick_( k22_ , t . wid * ( uPass == 1 ? 1.9 : 1.1 ) , t . wid );
t . brush = pick_( k22_ , pick ( uPass == 1 ? SCRUB : DRAG , r2 . w ) , t . brush );
t . alpha = pick_( k22_ , 0.74 * calm , t . alpha );
t . dry = pick_( k22_ , 0.55 , t . dry );
t . height = pick_( k22_ , 0.12 , t . height );
t . lab = pick_( k22_ , c , t . lab );
t . lab2 = pick_( k22_ , c + vec3 ( 0.014 , 0.0 , 0.002 ) , t . lab2 );
}
}
void hair ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool k1_ = uFaces > 0;
{
vec4 h  = headAt ( f . p );
float S  = brushFor ( h );
bool k2_ = k1_ && ( uPass == 4 || r2 . z > ( uPass == 5 ? 1.0 : uPass == 1 ? 0.24 / ( S * S ) : 0.045 / S ) );
{
t . alpha = pick_( k2_ , 0.0 , t . alpha );
live_ = live_ && ! k2_;
bool k3_ = k2_ && live_;
}
bool k4_ = k1_ && live_;
float way  = atan ( f . dir . y , f . dir . x ) + 0.26 * even ( vnoise ( f . p * 0.013 / S , 49u ) );
float lane  = vnoise ( vec2 ( dot ( f . p , vec2 ( - f . dir . y , f . dir . x ) ) * 0.048 , dot ( f . p , f . dir ) * 0.007 ) / S + 7.0 , 47u );
float L  = lit ( f . n ) + 0.9 * ( lane - 0.5 );
bool brow  = matAt ( f . p + normalize ( h . xy - f . p + 1e-4 ) * 17.0 * S ) == 11;
vec3 c  = shine ( f . lab , L , 1.1 );
c = mix ( c , C_shadow + vec3 ( - 0.03 , 0.024 , 0.0 ) , 0.46 * fall ( 0.44 , 0.26 , lane ) );
c = mix ( c , C_pollen , 0.30 * smoothstep ( 0.58 , 0.76 , lane ) * smoothstep ( - 0.15 , 0.25 , lit ( f . n ) ) );
bool k5_ = k4_ && ( brow );
{
c . x = pick_( k5_ , c . x - ( 0.06 ) , c . x );
c = pick_( k5_ , mix ( c , C_shadow + vec3 ( - 0.06 , 0.014 , 0.0 ) , 0.36 ) , c );
}
c = broken ( c , vec3 ( 0.05 , 0.016 , 0.24 ) , r1 );
t . ang = pick_( k4_ , way + even ( r2 . x ) * 0.13 , t . ang );
t . bend = pick_( k4_ , ( vnoise ( f . p * 0.011 , 48u ) < 0.5 ? - 1.0 : 1.0 ) * mix ( 0.05 , 0.55 , r2 . y ) , t . bend );
bool k6_ = k4_ && ( uPass == 5 );
{
c . x = pick_( k6_ , c . x - ( 0.04 ) , c . x );
t . len = pick_( k6_ , 58.0 * max ( S , 0.8 ) , t . len );
t . wid = pick_( k6_ , 26.0 * max ( S , 0.95 ) , t . wid );
t . brush = pick_( k6_ , pick ( TOUCH , r1 . w ) , t . brush );
t . dry = pick_( k6_ , 0.12 , t . dry );
t . height = pick_( k6_ , 0.3 , t . height );
}
bool k7_ = k4_ && ! k6_;
bool k8_ = k7_ && ( uPass == 1 );
{
t . len = pick_( k8_ , mix ( 40.0 , 88.0 , r0 . z ) * S , t . len );
t . wid = pick_( k8_ , mix ( 10.0 , 19.0 , r0 . w ) * S , t . wid );
t . brush = pick_( k8_ , pick ( r1 . w < 0.6 ? TOUCH : DRAG , r2 . w ) , t . brush );
t . dry = pick_( k8_ , 0.28 , t . dry );
t . height = pick_( k8_ , 1.0 , t . height );
}
bool k9_ = k7_ && ! k8_;
{
bool light  = r1 . z < 0.5 && ! brow;
c = pick_( k9_ , light ? mix ( c + vec3 ( 0.06 , 0.0 , 0.01 ) , r1 . w < 0.35 ? C_skyLow : C_pollen , 0.26 ) : c - vec3 ( 0.07 , - 0.006 , 0.02 ) , c );
t . ang = pick_( k9_ , way , t . ang );
t . len = pick_( k9_ , mix ( 34.0 , 70.0 , r0 . z ) * S , t . len );
t . wid = pick_( k9_ , mix ( 4.5 , 8.0 , r0 . w ) * S , t . wid );
t . brush = pick_( k9_ , pick ( DRAG , r2 . w ) , t . brush );
t . dry = pick_( k9_ , 0.50 , t . dry );
t . height = pick_( k9_ , 1.0 , t . height );
}
t . lab = pick_( k4_ , c , t . lab );
t . lab2 = pick_( k4_ , c + vec3 ( 0.07 , 0.004 , 0.022 ) , t . lab2 );
slack = pick_( k4_ , 9.0 * S , slack );
live_ = live_ && ! k4_;
bool k10_ = k4_ && live_;
}
bool k11_ = live_;
float L  = lit ( f . n ) + 0.7 * ( vnoise ( f . p * 0.03 , 49u ) - 0.5 );
float k  = uPlace == 3 ? 1.0 : 0.62;
vec3 c  = shine ( f . lab , L , 1.3 );
c = mix ( c , C_shadow , 0.34 * fall ( 0.0 , - 0.5 , L ) );
c = mix ( c , C_pollen , 0.22 * smoothstep ( 0.05 , 0.4 , L ) );
t . ang = pick_( k11_ , atan ( f . dir . y , f . dir . x ) + even ( r2 . x ) * 0.24 , t . ang );
t . bend = pick_( k11_ , even ( r2 . y ) * 0.6 , t . bend );
c = broken ( c , vec3 ( uPass == 5 ? 0.03 : 0.06 , 0.016 , 0.24 ) , r1 );
bool k12_ = k11_ && ( uPass == 5 );
{
c . x = pick_( k12_ , c . x - ( 0.05 ) , c . x );
t . len = pick_( k12_ , 40.0 * k , t . len );
t . wid = pick_( k12_ , 15.0 * k , t . wid );
t . brush = pick_( k12_ , pick ( SCRUB , r1 . w ) , t . brush );
t . dry = pick_( k12_ , 0.3 , t . dry );
t . height = pick_( k12_ , 0.3 , t . height );
}
bool k13_ = k11_ && ! k12_;
{
bool k14_ = k13_ && ( uPass == 4 || ( uPass > 1 && r2 . z > 0.4 ) );
{
t . alpha = pick_( k14_ , 0.0 , t . alpha );
live_ = live_ && ! k14_;
bool k15_ = k14_ && live_;
}
bool k16_ = k13_ && live_;
t . len = pick_( k16_ , mix ( 28.0 , 64.0 , r0 . z ) * k , t . len );
t . wid = pick_( k16_ , mix ( 6.0 , 11.0 , r0 . w ) * k , t . wid );
bool k17_ = k16_ && ( uPass > 1 );
{
c = pick_( k17_ , c + ( vec3 ( 0.07 , 0.0 , 0.02 ) ) , c );
bool k18_ = k17_ && ( r1 . w > 0.8 );
c = pick_( k18_ , mix ( c , C_petalAlt , 0.4 ) , c );
t . wid = pick_( k17_ , t . wid * ( 0.7 ) , t . wid );
}
t . brush = pick_( k16_ , pick ( r1 . w < 0.6 ? DRAG : TOUCH , r2 . w ) , t . brush );
t . dry = pick_( k16_ , 0.55 , t . dry );
t . height = pick_( k16_ , 0.9 , t . height );
}
bool k19_ = k11_ && live_;
t . lab = pick_( k19_ , c , t . lab );
t . lab2 = pick_( k19_ , c + vec3 ( 0.04 , 0.0 , 0.01 ) , t . lab2 );
slack = pick_( k19_ , 5.0 , slack );
}
void leaves ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool k1_ = uPlace == 3 || f . glow > 0.01;
{
if ( k1_ ) hair ( t , f , r0 , r1 , r2 );
live_ = live_ && ! k1_;
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
float far  = f . bulge < 0.05 ? 1.0 : 0.0;
float haze  = f . bulge < 0.02 && f . detail < 0.45 ? 1.0 : 0.0;
float leafy  = smoothstep ( 0.55 , 0.75 , f . detail );
float tiny  = 1.0 - 0.42 * smoothstep ( 0.5 , 0.85 , f . detail );
float clump  = vnoise ( f . p * 0.034 , 47u ) * 0.65 + vnoise ( f . p * 0.075 , 48u ) * 0.35;
float L  = lit ( f . n ) + 1.5 * ( clump - 0.5 ) - 0.06;
vec3 c  = shine ( f . lab , L , 1.25 );
vec3 leaf  = c;
float C  = length ( f . lab . yz );
c = mix ( c , C_foliageDark , 0.50 * fall ( - 0.10 , - 0.50 , L ) * smoothstep ( 0.02 , 0.06 , C ) );
c = mix ( c , C_foliageLight , 0.32 * smoothstep ( 0.10 , 0.40 , L ) );
c = mix ( c , f . lab , 0.55 * leafy );
bool k4_ = k3_ && ( uMode == 0 );
{
float green  = smoothstep ( 0.012 , 0.045 , f . lab . z - f . lab . y ) * ( 1.0 - 0.6 * haze );
float kind_  = vnoise ( f . p * 0.021 + 7.0 , 52u );
vec2 olive  = mix ( vec2 ( - 0.086 , 0.040 ) , vec2 ( - 0.036 , 0.098 ) , smoothstep ( 0.34 , 0.66 , kind_ ) ) * ( 0.80 + 0.45 * smoothstep ( 0.35 , 0.65 , c . x ) );
c = pick_( k4_ , mix ( c , dusk ( vec3 ( c . x + 0.015 , olive ) ) , 0.55 * green ) , c );
c = pick_( k4_ , mix ( c , dusk ( OCHRE ) , 0.34 * green * smoothstep ( 0.62 , 0.80 , vnoise ( f . p * 0.030 + 3.0 , 53u ) ) ) , c );
c = pick_( k4_ , mix ( c , dusk ( vec3 ( 0.44 , - 0.030 , - 0.034 ) ) , 0.45 * green * fall ( - 0.12 , - 0.55 , L ) ) , c );
}
float fan  = length ( f . n . xy ) > 0.05 ? atan ( f . n . y , f . n . x ) : - 1.2;
t . ang = pick_( k3_ , fan + even ( r2 . x ) * 0.9 , t . ang );
t . bend = pick_( k3_ , even ( r2 . y ) * 0.4 , t . bend );
bool k5_ = k3_ && ( uPass == 5 );
{
c = pick_( k5_ , mix ( c , C_foliageDark , 0.35 * ( 1.0 - 0.75 * max ( haze , leafy ) ) ) , c );
c . x = pick_( k5_ , c . x - ( 0.05 - 0.03 * haze ) , c . x );
c = pick_( k5_ , broken ( c , vec3 ( 0.05 , 0.012 , 0.25 ) , r1 ) , c );
t . lab = pick_( k5_ , c , t . lab );
t . lab2 = pick_( k5_ , c + vec3 ( 0.04 , - 0.004 , 0.012 ) , t . lab2 );
t . len = pick_( k5_ , 33.0 * tiny , t . len );
t . wid = pick_( k5_ , 18.0 * tiny , t . wid );
t . brush = pick_( k5_ , pick ( TOUCH , r1 . w ) , t . brush );
t . dry = pick_( k5_ , 0.14 , t . dry );
t . height = pick_( k5_ , 0.35 , t . height );
slack = pick_( k5_ , 5.0 , slack );
live_ = live_ && ! k5_;
bool k6_ = k5_ && live_;
}
bool k7_ = k3_ && live_;
c = mix ( c , f . lab , 0.40 * far );
float dl  = even ( r1 . x ) * 0.075 * ( 1.0 - 0.5 * haze );
c = hueShift ( c , even ( r1 . y ) * 0.24 , 1.0 + even ( r1 . z ) * 0.28 );
c += vec3 ( dl , 0.03 * dl , 0.16 * dl );
bool k8_ = k7_ && ( haze > 0.5 );
c = pick_( k8_ , mix ( c , r1 . w < 0.5 ? C_hillFar : r1 . w < 0.8 ? C_foliage : C_skyLow , 0.22 ) , c );
t . len = pick_( k7_ , mix ( 10.0 , 23.0 , r0 . z ) * mix ( 1.0 , 0.7 , far ) * tiny , t . len );
t . wid = pick_( k7_ , mix ( 6.0 , 12.0 , r0 . w ) * mix ( 1.0 , 0.6 , far ) * tiny , t . wid );
t . brush = pick_( k7_ , pick ( r1 . w < 0.55 ? TOUCH : COMMA , r2 . w ) , t . brush );
t . dry = pick_( k7_ , 0.55 , t . dry );
t . height = pick_( k7_ , 0.9 , t . height );
bool k9_ = k7_ && ( r2 . z < 0.05 && far < 0.5 );
c = pick_( k9_ , mix ( c , r2 . w < 0.4 ? C_petalAlt : r2 . w < 0.7 ? C_petal + vec3 ( - 0.18 , 0.02 , 0.0 ) : C_shadow , 0.6 ) , c );
bool k10_ = k7_ && ( uPass == 2 );
{
bool k11_ = and_( k10_ , r2 . z > ( pick_( haze > 0.5 , 0.25 , 0.20 + 0.75 * smoothstep ( - 0.15 , 0.35 , L ) ) ) );
{
t . alpha = pick_( k11_ , 0.0 , t . alpha );
live_ = live_ && ! k11_;
bool k12_ = k11_ && live_;
}
bool k13_ = k10_ && live_;
c . x = pick_( k13_ , c . x + ( 0.045 * ( 1.0 - 0.6 * haze ) ) , c . x );
c . yz = pick_( k13_ , c . yz * ( 1.12 ) , c . yz );
c . z = pick_( k13_ , c . z + ( 0.012 ) , c . z );
t . len = pick_( k13_ , t . len * ( 0.72 ) , t . len );
t . wid = pick_( k13_ , t . wid * ( 0.72 ) , t . wid );
}
bool k14_ = k7_ && live_;
bool k15_ = k14_ && ( uPass == 3 );
{
bool k16_ = and_( k15_ , r2 . z > 0.42 * smoothstep ( 0.0 , 0.45 , L ) || haze > 0.5 );
{
t . alpha = pick_( k16_ , 0.0 , t . alpha );
live_ = live_ && ! k16_;
bool k17_ = k16_ && live_;
}
bool k18_ = k15_ && live_;
c = pick_( k18_ , mix ( c , C_foliageLight , 0.55 ) + vec3 ( 0.055 , 0.0 , 0.02 ) , c );
t . brush = pick_( k18_ , pick ( DRAG , r2 . w ) , t . brush );
t . dry = pick_( k18_ , 0.95 , t . dry );
t . len = pick_( k18_ , t . len * ( 0.8 ) , t . len );
t . wid = pick_( k18_ , t . wid * ( 0.8 ) , t . wid );
t . height = pick_( k18_ , 1.1 , t . height );
}
bool k19_ = k14_ && live_;
bool k20_ = k19_ && ( uPass == 4 );
{
t . alpha = pick_( k20_ , 0.0 , t . alpha );
live_ = live_ && ! k20_;
bool k21_ = k20_ && live_;
}
bool k22_ = k19_ && live_;
t . ang = pick_( k22_ , t . ang + ( 0.07 * sin ( uTime * ( 0.6 + 0.5 * r1 . w ) + r2 . w * 6.28 ) ) , t . ang );
t . lab = pick_( k22_ , c , t . lab );
t . lab2 = pick_( k22_ , c + vec3 ( 0.04 , - 0.004 , 0.012 ) , t . lab2 );
slack = pick_( k22_ , r2 . y < 0.45 ? 3.0 : 11.0 , slack );
}
void snow ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
float near  = clamp ( ( f . p . y - uHorizon ) / max ( 800.0 - uHorizon , 1.0 ) , 0.0 , 1.0 );
float size  = mix ( 0.5 , 1.1 , near );
float persp  = 1.0 / ( 0.25 + 0.75 * near );
float drift  = lucky ( vec2 ( f . p . x * 0.0019 + f . p . y * 0.003 , ( f . p . y - uHorizon ) * 0.021 * sqrt ( persp ) ) , 34u ) * 0.62 + vnoise ( vec2 ( f . p . x * 0.0062 , f . p . y * 0.055 * sqrt ( persp ) ) , 35u ) * 0.38;
float fleck  = vnoise ( f . p * vec2 ( 0.03 , 0.07 ) , 32u );
vec3 c  = mix ( f . lab , C_snow , 0.35 );
c = mix ( c , C_shadow + vec3 ( 0.07 , 0.0 , 0.0 ) , 0.52 * smoothstep ( 0.48 , 0.70 , drift ) );
c = mix ( c , C_petal + vec3 ( - 0.03 , 0.0 , 0.0 ) , 0.40 * fall ( 0.48 , 0.28 , drift ) );
c = mix ( c , C_skyLow , 0.26 * smoothstep ( 0.60 , 0.80 , fleck ) );
t . ang = - 0.05 + 0.20 * even ( vnoise ( f . p * 0.010 , 33u ) ) + even ( r2 . x ) * 0.22;
t . bend = even ( r2 . y ) * 0.3;
float grass  = pick_( uMode == 2 , smoothstep ( 0.0 , 0.055 , 0.5 * f . lab . z - f . lab . y ) * step ( float ( f . mat ) , 6.5 ) * step ( 5.5 , float ( f . mat ) ) , 0.0 );
float pull  = fract ( r1 . w * 7.31 );
c = mix ( c , mix ( C_snow , C_shadow + vec3 ( 0.13 , 0.0 , 0.0 ) , 0.35 * smoothstep ( 0.45 , 0.7 , drift ) ) , 0.72 * grass );
c = broken ( c , vec3 ( uPass == 5 ? 0.03 : 0.085 , 0.026 , 0.46 ) , r1 );
c . yz *= ( uMode == 2 ? 1.22 : 1.0 ) * ( 1.0 - 0.25 * uNight );
bool road  = f . mat == 5 && f . conf > 0.5;
bool rut  = road && uPass != 5 && pull < 0.17;
bool blade  = uPass != 5 && pull < 0.24 * grass;
bool k1_ = road;
{
t . ang = pick_( k1_ , atan ( f . dir . y , f . dir . x ) + even ( r2 . x ) * 0.18 , t . ang );
c = pick_( k1_ , pick_( rut , vec3 ( 0.45 , 0.034 , 0.024 ) + vec3 ( 0.05 , 0.010 , 0.012 ) * even ( r1 . x ) , mix ( c , vec3 ( 0.575 , 0.002 , - 0.022 ) , 0.72 ) ) , c );
}
bool k2_ = blade;
{
t . ang = pick_( k2_ , - 1.45 + 0.55 * even ( r2 . x ) , t . ang );
c = pick_( k2_ , vec3 ( 0.50 , - 0.022 , 0.034 ) + vec3 ( 0.07 , 0.004 , 0.012 ) * even ( r1 . x ) , c );
}
bool k3_ = uPass == 5;
{
c . x = pick_( k3_ , c . x - ( 0.035 ) , c . x );
t . len = pick_( k3_ , 42.0 , t . len );
t . wid = pick_( k3_ , 12.0 + 7.0 * near , t . wid );
t . brush = pick_( k3_ , pick ( SCRUB , r1 . w ) , t . brush );
t . dry = pick_( k3_ , 0.3 , t . dry );
t . height = pick_( k3_ , 0.3 , t . height );
}
bool k4_ = ! k3_;
{
bool k5_ = k4_ && ( uPass == 4 || uPass == 2 && r2 . z > 0.55 || uPass == 3 && r2 . z > 0.28 );
{
t . alpha = pick_( k5_ , 0.0 , t . alpha );
live_ = live_ && ! k5_;
bool k6_ = k5_ && live_;
}
bool k7_ = k4_ && live_;
bool k8_ = k7_ && ( uPass > 1 );
c . x = pick_( k8_ , c . x + ( 0.035 ) , c . x );
t . len = pick_( k7_ , mix ( 16.0 , 58.0 , r0 . z * r0 . z ) * size , t . len );
t . wid = pick_( k7_ , mix ( 5.0 , 11.5 , r0 . w ) * size * ( uPass > 1 ? 0.7 : 1.0 ) , t . wid );
bool k9_ = k7_ && ( rut );
{
t . len = pick_( k9_ , mix ( 40.0 , 74.0 , r0 . z ) * size , t . len );
t . wid = pick_( k9_ , t . wid * ( 0.72 ) , t . wid );
}
bool k10_ = k7_ && ( blade );
{
t . len = pick_( k10_ , mix ( 12.0 , 27.0 , r0 . z ) * size , t . len );
t . wid = pick_( k10_ , mix ( 3.4 , 5.6 , r0 . w ) * size , t . wid );
}
t . brush = pick_( k7_ , pick ( uPass == 3 ? DRAG : r1 . w < 0.6 ? TOUCH : COMMA , r2 . w ) , t . brush );
t . dry = pick_( k7_ , uPass == 3 ? 0.95 : 0.6 , t . dry );
t . height = pick_( k7_ , 1.0 , t . height );
}
bool k11_ = live_;
t . lab = pick_( k11_ , c , t . lab );
t . lab2 = pick_( k11_ , c + vec3 ( 0.035 , 0.004 , 0.004 ) , t . lab2 );
bool k12_ = k11_ && ( f . part != 0 );
slack = pick_( k12_ , 6.0 * size , slack );
}
void meadow ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool k1_ = uMode == 2 || uMode == 0 && f . lab . x > 0.78 && length ( f . lab . yz ) < 0.035;
{
if ( k1_ ) snow ( t , f , r0 , r1 , r2 );
live_ = live_ && ! k1_;
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
float near  = clamp ( ( f . p . y - uHorizon ) / max ( 800.0 - uHorizon , 1.0 ) , 0.0 , 1.0 );
float lean  = 0.22 * even ( vnoise ( f . p * 0.008 , 33u ) ) + 0.12;
vec3 c  = f . lab;
float patch_  = lucky ( vec2 ( f . p . x * 0.0045 + f . p . y * 0.0040 , f . p . y * 0.0145 ) , 34u ) * 0.72 + vnoise ( f . p * vec2 ( 0.016 , 0.045 ) , 35u ) * 0.28;
bool k4_ = k3_ && ( uMode == 0 && f . mat == 6 );
{
float green  = smoothstep ( 0.02 , 0.07 , f . lab . z - f . lab . y );
float deep  = mix ( 0.30 , 1.0 , smoothstep ( 0.0 , 0.35 , near ) );
float other  = lucky ( vec2 ( f . p . x * 0.0085 , f . p . y * 0.021 ) + 11.0 , 36u );
c . x = pick_( k4_ , c . x - ( 0.045 * green * deep ) , c . x );
c = pick_( k4_ , mix ( c , dusk ( SPRING ) , 0.62 * green * fall ( 0.47 , 0.32 , patch_ ) ) , c );
c = pick_( k4_ , mix ( c , dusk ( EMERALD ) , 0.84 * green * deep * smoothstep ( 0.46 , 0.56 , patch_ ) ) , c );
c = pick_( k4_ , mix ( c , C_shadow + vec3 ( - 0.09 , - 0.02 , 0.01 ) , 0.42 * deep * smoothstep ( 0.62 , 0.74 , patch_ ) ) , c );
c = pick_( k4_ , mix ( c , dusk ( EARTH ) , 0.50 * green * deep * smoothstep ( 0.62 , 0.76 , other ) ) , c );
c = pick_( k4_ , mix ( c , dusk ( OCHRE ) , 0.40 * green * fall ( 0.38 , 0.24 , other ) ) , c );
}
bool k5_ = k3_ && ! k4_;
{
c = pick_( k5_ , mix ( c , C_shadow + vec3 ( - 0.02 , - 0.008 , 0.012 ) , 0.38 * smoothstep ( 0.52 , 0.70 , patch_ ) ) , c );
c = pick_( k5_ , mix ( c , C_foliageLight + vec3 ( 0.02 , 0.0 , 0.012 ) , 0.42 * fall ( 0.46 , 0.28 , patch_ ) ) , c );
}
bool k6_ = k3_ && ( uMode == 1 );
{
float air  = exp ( - max ( f . p . y - uHorizon , 0.0 ) / 95.0 );
c = pick_( k6_ , mix ( c , C_hillFar + vec3 ( 0.01 , 0.0 , 0.0 ) , 0.80 * air ) , c );
c = pick_( k6_ , mix ( c , C_waterLight , 0.10 * ( 1.0 - air ) ) , c );
}
t . ang = pick_( k3_ , mix ( - 0.05 , - 1.5708 + lean , smoothstep ( 0.06 , 0.45 , near + 0.12 * even ( r0 . x ) ) ) + even ( r2 . x ) * 0.38 , t . ang );
t . bend = pick_( k3_ , even ( r2 . y ) * 0.25 , t . bend );
float size  = mix ( 0.42 , 1.1 , near );
bool k7_ = k3_ && ( uPass == 5 );
{
c . x = pick_( k7_ , c . x - ( 0.05 ) , c . x );
bool k8_ = k7_ && ( uMode == 0 && f . mat == 6 );
c . yz = pick_( k8_ , mix ( c . yz , r1 . w < 0.36 ? EARTH . yz : r1 . w < 0.58 ? C_shadow . yz : EMERALD . yz , 0.60 * smoothstep ( 0.02 , 0.07 , f . lab . z - f . lab . y ) ) , c . yz );
c = pick_( k7_ , broken ( c , vec3 ( 0.04 , 0.015 , 0.2 ) , r1 ) , c );
t . ang = pick_( k7_ , even ( r2 . x ) * 0.3 , t . ang );
t . len = pick_( k7_ , 44.0 , t . len );
t . wid = pick_( k7_ , 15.0 + 9.0 * near , t . wid );
t . lab = pick_( k7_ , c , t . lab );
t . lab2 = pick_( k7_ , c + vec3 ( 0.03 , 0.0 , 0.01 ) , t . lab2 );
t . brush = pick_( k7_ , pick ( uMode == 0 ? TOUCH : SCRUB , r1 . w ) , t . brush );
t . dry = pick_( k7_ , uMode == 0 ? 0.16 : 0.4 , t . dry );
t . height = pick_( k7_ , 0.3 , t . height );
live_ = live_ && ! k7_;
bool k9_ = k7_ && live_;
}
bool k10_ = k3_ && live_;
bool k11_ = k10_ && ( f . mat == 5 );
{
c = pick_( k11_ , mix ( f . lab , C_shadow + vec3 ( 0.16 , 0.0 , 0.0 ) , 0.30 * smoothstep ( 0.50 , 0.72 , patch_ ) ) , c );
c = pick_( k11_ , mix ( c , C_petal , 0.22 * fall ( 0.45 , 0.25 , patch_ ) ) , c );
float run  = atan ( f . dir . y , f . dir . x );
bool bank  = idAt ( f . p ) . b > 0.01;
t . ang = pick_( k11_ , pick_( f . conf < 0.5 , even ( r2 . x ) * 0.22 , pick_( bank , 0.30 * ( run - 3.1416 * floor ( run / 3.1416 + 0.5 ) ) + even ( r2 . x ) * 0.22 , run + even ( r2 . x ) * 0.36 ) ) , t . ang );
}
float dl  = even ( r1 . x ) * ( f . mat == 5 ? 0.038 : 0.085 );
c = hueShift ( c , even ( r1 . y ) * 0.27 , 1.0 + even ( r1 . z ) * 0.35 );
c += vec3 ( dl , 0.02 * dl , 0.13 * dl );
bool k12_ = k10_ && ( r2 . z < ( f . mat == 5 ? 0.02 : 0.06 ) );
c = pick_( k12_ , mix ( c , r2 . w < 0.5 ? C_petalAlt : C_shadow , 0.6 ) , c );
t . len = pick_( k10_ , mix ( 15.0 , 32.0 , r0 . z ) * size * ( f . mat == 5 ? 1.35 : 1.0 ) , t . len );
t . wid = pick_( k10_ , mix ( 4.5 , 9.0 , r0 . w ) * size , t . wid );
t . brush = pick_( k10_ , pick ( r1 . w < 0.6 ? TOUCH : COMMA , r2 . w ) , t . brush );
t . dry = pick_( k10_ , f . mat == 5 ? 0.42 : 0.55 , t . dry );
t . height = pick_( k10_ , 0.9 , t . height );
bool k13_ = k10_ && ( uPass == 2 );
{
bool k14_ = k13_ && ( r2 . z > 0.5 );
{
t . alpha = pick_( k14_ , 0.0 , t . alpha );
live_ = live_ && ! k14_;
bool k15_ = k14_ && live_;
}
bool k16_ = k13_ && live_;
c . x = pick_( k16_ , c . x + ( 0.035 ) , c . x );
c . yz = pick_( k16_ , c . yz * ( 1.18 ) , c . yz );
t . wid = pick_( k16_ , t . wid * ( 0.55 ) , t . wid );
}
bool k17_ = k10_ && live_;
bool k18_ = k17_ && ( uPass == 3 );
{
bool k19_ = k18_ && ( r2 . z > 0.24 );
{
t . alpha = pick_( k19_ , 0.0 , t . alpha );
live_ = live_ && ! k19_;
bool k20_ = k19_ && live_;
}
bool k21_ = k18_ && live_;
c = pick_( k21_ , f . mat == 5 ? mix ( c , C_cloud , 0.45 ) : mix ( c , C_foliageLight , 0.5 ) + vec3 ( 0.05 , 0.0 , 0.015 ) , c );
t . brush = pick_( k21_ , pick ( DRAG , r2 . w ) , t . brush );
t . dry = pick_( k21_ , 0.95 , t . dry );
}
bool k22_ = k17_ && live_;
bool k23_ = k22_ && ( uPass == 4 );
{
t . alpha = pick_( k23_ , 0.0 , t . alpha );
live_ = live_ && ! k23_;
bool k24_ = k23_ && live_;
}
bool k25_ = k22_ && live_;
t . lab = pick_( k25_ , c , t . lab );
t . lab2 = pick_( k25_ , c + vec3 ( 0.04 , 0.0 , 0.012 ) , t . lab2 );
bool k26_ = k25_ && ( f . part != 0 );
slack = pick_( k26_ , 6.0 * size , slack );
}
vec3 normalAt ( vec2 q ) {
vec2 n  = textureLod ( uForm , clamp ( q , vec2 ( 0.0 ) , BOARD ) / BOARD , 0.0 ) . xy;
return vec3 ( n , sqrt ( max ( 1.0 - dot ( n , n ) , 0.02 ) ) );
}
float broadLight ( vec2 p ) {
float s  = 0.0;
for ( int i = 0 ; i < TIMES ( 8 ) ; i ++ ) {
float a  = float ( i ) * 0.7854;
float r  = i % 2 == 0 ? 30.0 : 54.0;
vec2 q  = p + r * vec2 ( cos ( a ) , sin ( a ) );
s += lit ( normalAt ( matAt ( q ) == 11 ? q : p ) );
}
return s / 8.0;
}
float spot ( vec2 v ) {
return exp ( - dot ( v , v ) );
}
float patch_ ( vec2 v ) {
return fall ( 1.22 , 0.78 , length ( v ) );
}
vec3 planes ( vec2 p , out vec3 m_ , out float near_ , inout vec2 way ) {
bool live_ = true;
vec3 back_ = vec3(0);
vec3 d  = vec3 ( 0.0 );
m_ = vec3 ( 0.0 );
near_ = 1.0;
float W ;
float side  = uKey . x < 0.0 ? - 1.0 : 1.0;
bool k1_ = uFaces < 0;
{
vec4 f  = uFace [ 0 ];
float n  = uFace [ 1 ] . x;
vec2 q  = p + 40.0 * ( vec2 ( vnoise ( p * 0.011 , 82u ) , vnoise ( p * 0.011 , 83u ) ) - 0.5 );
vec2 v  = ( q - f . xy ) / f . zw;
v . x *= n;
float tear  = spot ( ( v - vec2 ( 1.10 , 0.10 ) ) / vec2 ( 0.34 , 0.75 ) );
float fold  = spot ( ( v - vec2 ( 0.45 , - 1.45 ) ) / vec2 ( 0.95 , 0.42 ) );
float bone  = spot ( ( v - vec2 ( - 0.55 , - 2.0 ) ) / vec2 ( 0.60 , 0.42 ) );
float bag  = spot ( ( v - vec2 ( 0.05 , 1.50 ) ) / vec2 ( 0.95 , 0.36 ) );
float cheek  = spot ( ( v - vec2 ( - 0.45 , 3.0 ) ) / vec2 ( 1.0 , 0.95 ) );
float nose  = smoothstep ( 1.30 , 1.85 , v . x );
float temple  = fall ( - 1.25 , - 1.95 , v . x );
way = pick_( k1_ , half_ ( mix ( dbl ( normalize ( vec2 ( - v . y / f . w , v . x * n / f . z ) + 1e-5 ) ) , dbl ( normalize ( vec2 ( - 0.62 * n , 1.0 ) ) ) , smoothstep ( 1.05 , 1.65 , length ( v * vec2 ( 1.0 , 0.74 ) ) ) ) ) , way );
m_ = pick_( k1_ , vec3 ( 0.85 * tear + 0.80 * cheek + 0.45 * bag , 0.85 * fold + 0.60 * bag + 0.80 * nose + 0.45 * temple , bone + 0.35 * cheek ) , m_ );
near_ = pick_( k1_ , smoothstep ( 0.9 , 1.9 , length ( v ) ) , near_ );
back_ = pick_( k1_ , vec3 ( - 0.045 , 0.026 , 0.004 ) * tear + vec3 ( - 0.095 , 0.014 , - 0.040 ) * fold + vec3 ( 0.030 , 0.0 , 0.016 ) * bone + vec3 ( - 0.055 , 0.014 , - 0.024 ) * bag + vec3 ( - 0.018 , 0.022 , 0.008 ) * cheek + vec3 ( - 0.085 , - 0.002 , - 0.034 ) * nose + vec3 ( - 0.035 , - 0.012 , - 0.006 ) * temple , back_ );
live_ = live_ && ! ( k1_ );
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
if ( k3_ ) for ( int i = 0 ; i < uFaces ; i ++ ) {
vec4 f  = uFace [ i * 3 ];
vec4 e  = uFace [ i * 3 + 1 ];
vec4 m  = uFace [ i * 3 + 2 ];
vec2 q  = p + 0.10 * f . z * ( vec2 ( vnoise ( p * 0.026 , 82u ) , vnoise ( p * 0.026 , 83u ) ) - 0.5 );
vec2 u  = ( q - f . xy ) / f . zw;
bool k4_ = abs ( u . x ) > 1.4 || abs ( u . y ) > 1.9;
if ( k4_ ) continue;
W = f . z;
u . x *= side;
vec2 lit_  = side > 0.0 ? e . zw : e . xy;
vec2 dim  = side > 0.0 ? e . xy : e . zw;
float mid  = 0.5 * ( e . y + e . w );
float D  = max ( m . y - mid , 0.35 * f . w );
float y  = ( q . y - mid ) / D;
float far  = ( dim . x - f . x ) * side / W;
float foot  = f . y + f . w;
float edge  = mix ( - 0.20 , max ( far - 0.12 , - 0.38 ) , smoothstep ( - 0.90 , - 0.30 , u . y ) );
edge = mix ( edge , - 0.29 , smoothstep ( 0.35 , 1.0 , y ) );
edge = mix ( edge , - 0.06 , smoothstep ( 1.05 , 1.90 , y ) );
float away  = fall ( edge + 0.05 , edge - 0.05 , u . x );
float turn_  = ( 1.0 - away ) * fall ( edge + 0.27 , edge + 0.10 , u . x );
float back  = away * smoothstep ( 0.84 , 0.97 , length ( u ) );
float fore  = patch_ ( ( u - vec2 ( 0.17 , mix ( - 0.95 , ( mid - f . y ) / f . w , 0.36 ) ) ) / vec2 ( 0.50 , 0.25 ) );
float cheek  = patch_ ( ( q - lit_ - vec2 ( side * 0.10 * W , 0.66 * D ) ) / vec2 ( 0.29 * W , 0.33 * D ) );
float cheek2  = patch_ ( ( q - dim - vec2 ( - side * 0.08 * W , 0.62 * D ) ) / vec2 ( 0.24 * W , 0.32 * D ) );
float bone  = patch_ ( ( q - lit_ - vec2 ( side * 0.13 * W , 0.34 * D ) ) / vec2 ( 0.21 * W , 0.085 * D ) );
float lids  = patch_ ( ( q - lit_ + vec2 ( side * 0.03 * W , 0.07 * D ) ) / vec2 ( 0.23 * W , 0.15 * D ) );
float lids2  = patch_ ( ( q - dim + vec2 ( - side * 0.03 * W , 0.07 * D ) ) / vec2 ( 0.24 * W , 0.17 * D ) );
float t  = ( q . y - mid + 0.10 * D ) / max ( m . w - mid + 0.10 * D , 1.0 );
float nw  = mix ( 0.05 , 0.155 , clamp ( t * t , 0.0 , 1.0 ) );
float xn  = ( p . x - mix ( 0.5 * ( e . x + e . z ) , m . z , clamp ( t , 0.0 , 1.0 ) ) ) * side / W;
float on  = smoothstep ( 0.0 , 0.14 , t ) * fall ( 1.13 , 1.04 , t );
float ridge  = on * smoothstep ( - 0.008 , 0.012 , xn ) * fall ( 0.080 , 0.056 , xn );
float flank  = on * fall ( 0.008 , - 0.010 , xn ) * smoothstep ( - nw - 0.030 , - nw + 0.005 , xn );
float wing  = on * smoothstep ( 0.065 , 0.085 , xn ) * fall ( nw + 0.030 , nw , xn ) * smoothstep ( 0.45 , 0.8 , t );
float under  = patch_ ( ( q - m . zw - vec2 ( - side * 0.05 * W , 0.105 * D ) ) / vec2 ( 0.17 * W , 0.055 * D ) );
float over_  = patch_ ( ( q - vec2 ( m . x , mix ( m . w , m . y , 0.58 ) ) ) / vec2 ( 0.30 * W , 0.13 * D ) );
float lap  = patch_ ( ( q - m . xy - vec2 ( 0.0 , 0.24 * D ) ) / vec2 ( 0.20 * W , 0.055 * D ) );
float chin  = patch_ ( ( q - vec2 ( m . x + side * 0.05 * W , mix ( m . y , foot , 0.62 ) ) ) / vec2 ( 0.27 * W , 0.115 * f . w ) );
float jaw  = smoothstep ( 0.86 , 0.97 , length ( u ) ) * smoothstep ( 0.45 , 0.75 , u . y );
float neck  = smoothstep ( 0.97 , 1.09 , u . y );
d = vec3 ( - 0.030 , 0.002 , 0.004 );
d = mix ( d , vec3 ( - 0.066 , 0.026 , 0.024 ) , 0.75 * turn_ );
d = mix ( d , vec3 ( - 0.010 , 0.000 , 0.016 ) , fore );
d = mix ( d , uMode == 2 ? vec3 ( - 0.050 , 0.028 , 0.022 ) : vec3 ( - 0.060 , 0.040 , 0.010 ) , 0.75 * cheek );
d = mix ( d , vec3 ( 0.008 , 0.014 , 0.000 ) , bone );
d = mix ( d , vec3 ( - 0.062 , - 0.006 , - 0.002 ) , 0.5 * over_ );
d = mix ( d , vec3 ( 0.010 , 0.012 , 0.004 ) , chin );
d = mix ( d , vec3 ( - 0.125 , 0.018 , uMode == 1 ? - 0.050 : uMode == 2 ? - 0.006 : - 0.036 ) , away );
d = mix ( d , vec3 ( - 0.125 , 0.040 , uMode == 2 ? - 0.004 : - 0.018 ) , 0.75 * away * cheek2 );
d += vec3 ( 0.040 , - 0.014 , - 0.008 ) * back;
d = mix ( d , vec3 ( - 0.120 , 0.016 , - 0.034 ) , 0.75 * lids );
d = mix ( d , vec3 ( - 0.190 , 0.012 , - 0.060 ) , 0.80 * lids2 );
d = mix ( d , vec3 ( 0.012 , 0.008 , 0.016 ) , ridge );
d = mix ( d , vec3 ( - 0.165 , 0.018 , - 0.050 ) , flank );
d = mix ( d , vec3 ( - 0.080 , 0.056 , 0.026 ) , 0.8 * wing );
d = mix ( d , vec3 ( - 0.200 , 0.026 , - 0.040 ) , 0.9 * under );
d = mix ( d , vec3 ( - 0.115 , 0.020 , - 0.018 ) , 0.8 * lap );
d = mix ( d , vec3 ( - 0.110 , 0.018 , - 0.030 ) , 0.8 * jaw );
d = mix ( d , vec3 ( - 0.085 , 0.026 , uMode == 2 ? 0.006 : - 0.010 ) , neck );
vec2 round_  = normalize ( vec2 ( - u . y / f . w , u . x * side / f . z ) + 1e-5 );
vec2 r1_  = q - lit_ - vec2 ( - side * 0.10 * W , 0.40 * D );
way = dbl ( normalize ( vec2 ( 0.62 * side , 1.0 ) ) );
way = mix ( way , dbl ( normalize ( vec2 ( - r1_ . y , r1_ . x ) + 1e-4 ) ) , clamp ( cheek + bone , 0.0 , 1.0 ) );
way = mix ( way , dbl ( normalize ( vec2 ( 1.0 , 0.45 * u . x * side ) ) ) , max ( fall ( - 0.30 , - 0.55 , y ) , max ( lids , lids2 ) ) );
way = mix ( way , dbl ( vec2 ( 0.10 * side , 1.0 ) ) , max ( ridge , flank ) );
way = mix ( way , dbl ( normalize ( vec2 ( 1.0 , - 0.35 * u . x * side ) ) ) , max ( max ( chin , over_ ) , max ( lap , under ) ) );
way = half_ ( mix ( way , dbl ( round_ ) , max ( 0.85 * away * ( 1.0 - max ( lids2 , flank ) ) , smoothstep ( 0.70 , 0.95 , length ( u ) ) ) ) );
m_ = vec3 ( clamp ( cheek + 0.7 * turn_ + wing + 0.5 * cheek2 , 0.0 , 1.0 ) , clamp ( away + 0.7 * max ( lids , lids2 ) + flank + under + jaw + neck , 0.0 , 1.0 ) , clamp ( fore + bone + ridge + 0.6 * chin , 0.0 , 1.0 ) );
near_ = smoothstep ( 0.16 , 0.46 , min ( min ( distance ( q , lit_ ) , distance ( q , dim ) ) , min ( distance ( q , m . zw ) , 1.15 * distance ( q , m . xy ) ) ) / W );
break;
}
back_ = pick_( k3_ , d , back_ );
live_ = live_ && ! ( k3_ );
bool k5_ = k3_ && live_;
return back_;
}
void flesh ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool lone  = uFaces < 0;
float S  = pick_( lone , 2.3 , brushFor ( headAt ( f . p ) ) );
bool k1_ = uPass == 4 || r2 . z > ( uPass == 5 ? 1.0 : uPass == 1 ? 0.70 / ( S * S ) : ( uPass == 2 ? 0.095 : 0.060 ) / ( S * S ) );
{
t . alpha = pick_( k1_ , 0.0 , t . alpha );
live_ = live_ && ! k1_;
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
vec3 m ;
vec2 way  = f . dir;
float close ;
float L  = pick_( lone , 0.10 , broadLight ( f . p ) );
vec3 d ; if ( k3_ ) d = planes ( f . p , m , close , way );
d *= uMode == 1 ? vec3 ( 1.05 , 0.72 , 0.72 ) : uMode == 2 || uNight > 0.5 ? vec3 ( 1.30 , 1.0 , 1.0 ) : vec3 ( 1.0 );
float ruddy  = smoothstep ( 0.0 , 0.02 , f . lab . y ) * smoothstep ( 0.0 , 0.03 , f . lab . z );
vec3 c  = vec3 ( f . lab . x - 0.020 + 0.06 * clamp ( L * 1.4 , - 0.5 , 0.35 ) , f . lab . yz * mix ( vec2 ( 0.9 ) , lone ? vec2 ( 0.92 , 0.84 ) : vec2 ( 0.66 , 0.90 ) , ruddy ) ) + d;
bool k4_ = k3_ && ( ! lone );
{
vec2 up  = normalize ( f . p - headAt ( f . p ) . xy + 1e-4 );
bool k5_ = and_( k4_ , matAt ( f . p + up * 13.0 * S ) == 7 );
{
c = pick_( k5_ , c + ( vec3 ( - 0.105 , 0.012 , - 0.034 ) * ( uMode == 1 ? 0.7 : 1.0 ) * mix ( 0.10 , 1.0 , close ) ) , c );
m . y = pick_( k5_ , max ( m . y , 0.8 ) , m . y );
m . z = pick_( k5_ , 0.0 , m . z );
}
}
float run  = atan ( way . y , way . x ) + ( lone ? 0.50 : 0.26 ) * even ( vnoise ( f . p * ( lone ? 0.006 : 0.012 ) , 85u ) );
t . ang = pick_( k3_ , run + even ( r2 . x ) * 0.26 , t . ang );
t . bend = pick_( k3_ , ( vnoise ( f . p * 0.010 , 86u ) < 0.5 ? - 1.0 : 1.0 ) * mix ( 0.0 , 0.45 , r2 . y ) , t . bend );
bool k6_ = k3_ && ( uPass == 5 );
{
c . x = pick_( k6_ , c . x - ( 0.012 ) , c . x );
c = pick_( k6_ , broken ( c , vec3 ( 0.04 , 0.014 , 0.20 ) , r1 ) , c );
t . len = pick_( k6_ , 47.0 * max ( S , 0.9 ) , t . len );
t . wid = pick_( k6_ , 27.0 * max ( S , 1.0 ) * mix ( 0.85 , 1.0 , close ) , t . wid );
t . lab = pick_( k6_ , c , t . lab );
t . lab2 = pick_( k6_ , c + vec3 ( 0.03 , 0.0 , 0.0 ) , t . lab2 );
t . brush = pick_( k6_ , pick ( TOUCH , r1 . w ) , t . brush );
t . dry = pick_( k6_ , 0.1 , t . dry );
t . height = pick_( k6_ , 0.3 , t . height );
rim = pick_( k6_ , 11.0 , rim );
slack = pick_( k6_ , 7.0 , slack );
live_ = live_ && ! k6_;
bool k7_ = k6_ && live_;
}
bool k8_ = k3_ && live_;
float k  = mix ( 0.42 , 1.0 , close );
float shade_  = min ( m . y , 1.0 );
bool k9_ = k8_ && ( uPass == 1 );
{
bool k10_ = k9_ && ( r2 . z > 0.21 / ( k * S * S * mix ( 0.75 , 1.0 , close ) ) );
{
t . alpha = pick_( k10_ , 0.0 , t . alpha );
live_ = live_ && ! k10_;
bool k11_ = k10_ && live_;
}
bool k12_ = k9_ && live_;
vec3 other  = shade_ > 0.5 ? ( r1 . x < 0.40 ? C_shadow + vec3 ( 0.06 , 0.012 , 0.018 ) : r1 . x < 0.75 ? vec3 ( 0.560 , 0.066 , - 0.004 ) : vec3 ( 0.600 , - 0.014 , 0.018 ) ) : ( r1 . x < 0.40 ? C_cloud - vec3 ( 0.03 , 0.0 , 0.0 ) : r1 . x < 0.72 ? vec3 ( 0.765 , 0.036 , 0.092 ) : vec3 ( 0.715 , 0.078 , 0.036 ) );
c = pick_( k12_ , broken ( c , vec3 ( 0.050 , 0.020 , 0.26 ) , r1 ) , c );
bool k13_ = k12_ && ( r1 . w < 0.42 );
c = pick_( k13_ , vec3 ( c . x + 0.4 * ( other . x - c . x ) * ( shade_ > 0.5 ? 0.5 : 1.0 ) , mix ( c . yz , other . yz , mix ( 0.30 , 0.62 , r1 . y ) * mix ( 0.4 , 1.0 , ruddy ) * ( shade_ > 0.5 ? 0.45 : 0.65 ) ) ) , c );
t . len = pick_( k12_ , mix ( 38.0 , 82.0 , r0 . z ) * S * k , t . len );
t . wid = pick_( k12_ , mix ( 9.5 , 17.0 , r0 . w ) * S * mix ( 0.62 , 1.0 , close ) , t . wid );
t . brush = pick_( k12_ , pick ( r2 . w < 0.72 ? TOUCH : r2 . w < 0.88 ? DRAG : COMMA , r2 . w * 7.3 - floor ( r2 . w * 7.3 ) ) , t . brush );
t . dry = pick_( k12_ , 0.34 , t . dry );
t . height = pick_( k12_ , 0.85 , t . height );
t . lab2 = pick_( k12_ , c + vec3 ( 0.045 , 0.004 , 0.010 ) , t . lab2 );
}
bool k14_ = k8_ && ! k9_;
{
float blood  = 0.70 * min ( m . x , 1.0 ) * ruddy * ( 1.0 - shade_ );
vec3 fine  = pick_( shade_ > 0.5 , ( pick_( r1 . x < 0.5 , mix ( c , C_shadow , 0.55 ) + vec3 ( 0.05 * even ( r1 . z ) , 0.0 , 0.0 ) , mix ( c , vec3 ( 0.660 , - 0.010 , 0.014 ) , 0.45 ) ) ) , r1 . x < 0.55 + 0.4 * m . z ? mix ( c , C_cloud , 0.50 ) + vec3 ( 0.02 , 0.0 , 0.0 ) : mix ( c , vec3 ( 0.760 , 0.030 , 0.096 ) , 0.55 ) );
c = pick_( k14_ , r1 . w < blood ? mix ( c , vec3 ( 0.640 , 0.112 , 0.056 ) , mix ( 0.30 , 0.62 , r1 . y ) ) : fine , c );
c . yz = pick_( k14_ , c . yz * ( uMode == 1 ? 0.75 : 1.0 ) , c . yz );
t . len = pick_( k14_ , mix ( 26.0 , 60.0 , r0 . z ) * S * k , t . len );
t . wid = pick_( k14_ , mix ( 4.2 , 8.2 , r0 . w ) * S * mix ( 0.7 , 1.0 , close ) , t . wid );
t . ang = pick_( k14_ , run + even ( r2 . x ) * 0.14 , t . ang );
t . brush = pick_( k14_ , pick ( r1 . z < 0.45 ? COMMA : r1 . z < 0.75 ? DRAG : TOUCH , r2 . w ) , t . brush );
t . alpha = pick_( k14_ , 0.90 , t . alpha );
t . dry = pick_( k14_ , 0.55 , t . dry );
t . height = pick_( k14_ , 1.0 , t . height );
t . lab2 = pick_( k14_ , c + vec3 ( 0.035 , 0.0 , 0.008 ) , t . lab2 );
}
bool k15_ = k8_ && live_;
rim = pick_( k15_ , 8.0 , rim );
t . lab = pick_( k15_ , c , t . lab );
slack = pick_( k15_ , r2 . y < 0.5 ? 1.0 : 5.0 , slack );
}
void fur ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool k1_ = uPass == 4 || r2 . z > ( uPass == 5 ? 1.0 : uPass == 1 ? 0.46 : uPass == 2 ? 0.20 : 0.12 );
{
t . alpha = pick_( k1_ , 0.0 , t . alpha );
live_ = live_ && ! k1_;
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
float form  = lit ( f . n );
float tuft  = vnoise ( f . p * 0.020 , 49u ) - 0.5;
float small  = smoothstep ( 0.62 , 0.88 , f . detail );
float k  = r1 . w;
vec2 across  = vec2 ( - f . dir . y , f . dir . x ) * 24.0;
bool k4_ = and_( k3_ , or_( partAt ( f . p + across ) != f . part , partAt ( f . p - across ) != f . part ) );
small = pick_( k4_ , max ( small , 0.45 ) , small );
vec3 c  = shine ( f . lab , form + 0.35 * tuft , 1.1 );
c . x += 0.13 * clamp ( form , - 0.65 , 0.40 ) + 0.04 * tuft;
c = mix ( c , C_shadow , 0.14 * fall ( 0.0 , - 0.5 , form ) );
c = mix ( c , C_cloud , 0.20 * smoothstep ( 0.05 , 0.40 , form ) );
t . ang = pick_( k3_ , atan ( f . dir . y , f . dir . x ) + 0.55 * even ( vnoise ( f . p * 0.012 , 48u ) ) + even ( r2 . x ) * 0.12 , t . ang );
t . bend = pick_( k3_ , ( vnoise ( f . p * 0.013 , 46u ) + 0.08 * even ( r2 . y ) < 0.5 ? - 1.0 : 1.0 ) * mix ( 0.35 , 1.15 , r0 . y ) , t . bend );
bool k5_ = k3_ && ( uPass == 5 );
{
c . x = pick_( k5_ , c . x - ( 0.035 ) , c . x );
c = pick_( k5_ , broken ( c , vec3 ( 0.035 , 0.014 , 0.22 ) , r1 ) , c );
t . len = pick_( k5_ , 46.0 * mix ( 1.0 , 0.62 , small ) , t . len );
t . wid = pick_( k5_ , 25.0 * mix ( 1.0 , 0.62 , small ) , t . wid );
t . lab = pick_( k5_ , c , t . lab );
t . lab2 = pick_( k5_ , c + vec3 ( 0.03 , 0.0 , 0.006 ) , t . lab2 );
t . brush = pick_( k5_ , pick ( TOUCH , r1 . w ) , t . brush );
t . dry = pick_( k5_ , 0.15 , t . dry );
t . height = pick_( k5_ , 0.3 , t . height );
slack = pick_( k5_ , 5.0 , slack );
live_ = live_ && ! k5_;
bool k6_ = k5_ && live_;
}
bool k7_ = k3_ && live_;
float shade_  = fall ( 0.05 , - 0.35 , form );
vec3 dark  = mix ( c , C_shadow , 0.20 ) + vec3 ( - 0.13 , 0.006 , 0.0 );
c = k < 0.05 + 0.10 * shade_ ? dark : k < 0.17 ? mix ( c , C_shadow + vec3 ( 0.16 , 0.0 , 0.0 ) , 0.26 ) : k < 0.23 ? mix ( c , C_fruit , 0.30 ) : k < 0.33 ? mix ( c , C_pollen , 0.24 ) : k < 0.33 + 0.28 * ( 1.0 - shade_ ) ? mix ( c , C_cloud , 0.28 ) + vec3 ( 0.02 , 0.0 , 0.004 ) : c;
c = broken ( c , vec3 ( 0.034 , 0.013 , 0.20 ) , r1 );
bool k8_ = k7_ && ( uPass > 1 );
c . x = pick_( k8_ , c . x + ( 0.02 + 0.05 * max ( form , 0.0 ) ) , c . x );
t . len = pick_( k7_ , mix ( 34.0 , 78.0 , r0 . z ) * mix ( 1.0 , 0.50 , small ) , t . len );
t . wid = pick_( k7_ , mix ( 6.0 , 11.0 , r0 . w ) * mix ( 1.0 , 0.62 , small ) * ( uPass > 1 ? 0.62 : 1.0 ) , t . wid );
t . brush = pick_( k7_ , pick ( uPass == 3 ? DRAG : r1 . x < 0.7 ? COMMA : TOUCH , r2 . w ) , t . brush );
t . dry = pick_( k7_ , uPass == 3 ? 0.75 : 0.42 , t . dry );
t . height = pick_( k7_ , 0.95 , t . height );
t . lab = pick_( k7_ , c , t . lab );
t . lab2 = pick_( k7_ , c + vec3 ( 0.035 , 0.0 , 0.008 ) , t . lab2 );
slack = pick_( k7_ , r2 . y < 0.4 ? 4.0 : 13.0 , slack );
}
float sway ( vec2 p ) {
return 4.5 * smoothstep ( 60.0 , 640.0 , p . y ) * smoothstep ( 0.0 , 70.0 , p . x ) * sin ( uTime * 0.42 + p . x * 0.012 - p . y * 0.0045 );
}
void things ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool k1_ = f . mat == 13 && f . glow > 0.03;
{
if ( k1_ ) fur ( t , f , r0 , r1 , r2 );
live_ = live_ && ! k1_;
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
bool k4_ = k3_ && ( f . mat == 11 && uFaces != 0 && f . detail < 0.75 );
{
if ( k4_ ) flesh ( t , f , r0 , r1 , r2 );
live_ = live_ && ! k4_;
bool k5_ = k4_ && live_;
}
bool k6_ = k3_ && live_;
float L  = pick_( f . mat == 11 , broadLight ( f . p ) , lit ( f . n ) );
float flow  = atan ( f . dir . y , f . dir . x );
float small  = smoothstep ( 0.45 , 0.95 , f . detail );
vec3 c  = shine ( f . lab , L , 1.0 );
vec3 amt  = vec3 ( 0.065 , 0.018 , 0.20 );
vec2 size  = vec2 ( 26.0 , 7.5 );
float wander  = 0.22;
bool k7_ = k6_ && ( f . mat == 9 );
{
size = pick_( k7_ , vec2 ( 36.0 , 11.0 ) , size );
flow = pick_( k7_ , - 0.30 + 0.5 * even ( vnoise ( f . p * 0.012 , 37u ) ) , flow );
amt = pick_( k7_ , vec3 ( 0.058 , 0.030 , 0.42 ) , amt );
wander = pick_( k7_ , 0.34 , wander );
float dap  = vnoise ( f . p * 0.022 + 3.0 , 38u );
float sunny  = uMode == 1 ? 0.2 : 1.0;
c = pick_( k7_ , mix ( c , C_shadow + vec3 ( 0.17 , 0.012 , - 0.012 ) , 0.50 * sunny * smoothstep ( 0.52 , 0.70 , dap ) ) , c );
c = pick_( k7_ , mix ( c , C_cloud , 0.40 * sunny * fall ( 0.44 , 0.26 , dap ) ) , c );
bool k8_ = k7_ && ( uPass != 5 && r1 . w > 0.84 );
c = pick_( k8_ , mix ( c , r2 . z < 0.4 ? C_petal : r2 . z < 0.7 ? C_skyLow : C_foliageLight + vec3 ( 0.06 , 0.0 , 0.0 ) , 0.48 * sunny ) , c );
}
bool k9_ = k6_ && ( f . mat == 8 );
{
size = pick_( k9_ , f . bulge < 0.05 ? vec2 ( 20.0 , 6.5 ) : vec2 ( 26.0 , 8.0 ) , size );
amt = pick_( k9_ , vec3 ( 0.05 , 0.014 , 0.24 ) , amt );
wander = pick_( k9_ , 0.4 , wander );
bool k10_ = k9_ && ( f . bulge < 0.05 );
flow = pick_( k10_ , - 0.55 , flow );
}
bool k11_ = k6_ && ( f . mat == 11 );
{
size = pick_( k11_ , vec2 ( 27.0 , 10.0 ) , size );
amt = pick_( k11_ , vec3 ( 0.030 , 0.018 , 0.22 ) , amt );
wander = pick_( k11_ , 0.30 , wander );
float spot  = vnoise ( f . p * 0.014 , 39u );
float warm  = smoothstep ( - 0.05 , 0.22 , L ) * ( 1.0 - small );
float sh  = fall ( - 0.10 , - 0.45 , L ) * ( 1.0 - small );
c = pick_( k11_ , hueShift ( c , 0.24 * warm , 1.0 + 0.20 * warm ) , c );
c = pick_( k11_ , mix ( c , C_fruit + vec3 ( 0.14 , 0.0 , 0.0 ) , 0.20 * smoothstep ( 0.52 , 0.75 , spot ) * ( 1.0 - small ) ) , c );
c = pick_( k11_ , mix ( c , vnoise ( f . p * 0.03 , 40u ) < 0.55 ? C_shadow + vec3 ( 0.20 , 0.015 , 0.0 ) : C_foliage + vec3 ( 0.10 , 0.0 , 0.0 ) , 0.26 * sh ) , c );
}
bool k12_ = k6_ && ( f . mat == 12 );
{
size = pick_( k12_ , vec2 ( 40.0 , 10.0 ) , size );
amt = pick_( k12_ , vec3 ( 0.055 , 0.022 , 0.30 ) , amt );
float s  = fall ( 0.0 , - 0.40 , L );
float l  = smoothstep ( 0.02 , 0.24 , L );
c = pick_( k12_ , mix ( c , C_shadow + vec3 ( 0.02 , 0.014 , 0.0 ) , 0.36 * s ) , c );
c = pick_( k12_ , mix ( c , C_cloud , 0.42 * l * smoothstep ( 0.25 , 0.6 , vnoise ( f . p * 0.045 , 54u ) ) ) , c );
bool k13_ = k12_ && ( uPass != 5 && r1 . w > 0.90 );
c = pick_( k13_ , mix ( c , C_petal , 0.36 ) , c );
}
bool k14_ = and_( k6_ , and_( and_( and_( f . mat == 12 , uFaces > 0 ) , f . glow < 0.01 ) , f . p . y > headAt ( f . p ) . y ) );
{
vec4 h  = headAt ( f . p );
size = pick_( k14_ , vec2 ( 104.0 , 27.0 ) * clamp ( h . z / 130.0 , 0.8 , 1.3 ) , size );
amt . x = pick_( k14_ , 0.042 , amt . x );
flow = pick_( k14_ , 1.5708 - 0.50 * clamp ( ( f . p . x - h . x ) / ( 2.0 * h . z ) , - 1.0 , 1.0 ) + 0.50 * even ( vnoise ( f . p * 0.007 , 88u ) ) , flow );
wander = pick_( k14_ , 0.10 , wander );
bool k15_ = and_( k14_ , and_( uPass == 1 , r2 . z > mix ( 0.28 , 0.60 , smoothstep ( 720.0 , 800.0 , f . p . y ) ) ) || uPass > 1 && r2 . z > 0.07 );
{
t . alpha = pick_( k15_ , 0.0 , t . alpha );
live_ = live_ && ! k15_;
bool k16_ = k15_ && live_;
}
bool k17_ = k14_ && live_;
}
bool k18_ = k6_ && live_;
bool k19_ = k18_ && ( f . mat == 12 && uFaces == 0 && f . detail < 0.22 && f . glow < 0.01 );
{
size = pick_( k19_ , vec2 ( 84.0 , 22.0 ) , size );
amt . x = pick_( k19_ , 0.042 , amt . x );
flow = pick_( k19_ , 1.5708 + 0.55 * even ( vnoise ( f . p * 0.007 , 88u ) ) , flow );
wander = pick_( k19_ , 0.10 , wander );
bool k20_ = k19_ && ( uPass > 1 && r2 . z > 0.09 );
{
t . alpha = pick_( k20_ , 0.0 , t . alpha );
live_ = live_ && ! k20_;
bool k21_ = k20_ && live_;
}
bool k22_ = k19_ && live_;
}
bool k23_ = k18_ && live_;
bool k24_ = k23_ && ( f . mat == 13 || f . mat == 14 );
{
float turn  = - 0.75 + 1.9 * even ( vnoise ( f . p * 0.0085 + 9.0 , 58u ) );
vec2 d  = mix ( dbl ( vec2 ( cos ( turn ) , sin ( turn ) ) ) , dbl ( f . dir ) , smoothstep ( 0.42 , 0.58 , f . detail ) * 0.92 + 0.08 );
d = half_ ( d );
flow = pick_( k24_ , atan ( d . y , d . x ) , flow );
}
bool plain  = ( f . mat == 13 || f . mat == 14 ) && f . detail < 0.5;
bool k25_ = k23_ && ( f . mat == 13 );
{
size = pick_( k25_ , pick_( plain , vec2 ( 31.0 , 12.5 ) , mix ( vec2 ( 44.0 , 13.0 ) , vec2 ( 24.0 , 8.0 ) , smoothstep ( 0.62 , 0.82 , f . detail ) ) ) , size );
amt = pick_( k25_ , plain ? vec3 ( 0.062 , 0.028 , 0.38 ) : vec3 ( 0.075 , 0.022 , 0.26 ) , amt );
wander = pick_( k25_ , plain ? 0.42 : 0.45 , wander );
bool k26_ = k25_ && ( plain && uPass != 5 );
{
float g  = r2 . x * 0.5 + 0.5 * r1 . w;
float loud  = uMode == 1 && f . glow > 0.01 ? 0.05 : uMode == 2 && f . glow > 0.02 ? 0.24 : 0.43;
bool k27_ = k26_ && ( L > 0.0 && g < 0.20 );
c = pick_( k27_ , mix ( c , C_cloud , loud ) , c );
bool k28_ = k26_ && ! k27_;
bool k29_ = k28_ && ( L < 0.02 && g > 0.80 );
c = pick_( k29_ , mix ( c , r2 . w < 0.6 ? C_shadow : C_waterDeep , loud ) , c );
bool k30_ = k28_ && ! k29_;
bool k31_ = k30_ && ( g > 0.47 && g < 0.53 );
c = pick_( k31_ , mix ( c , C_foliage , 0.7 * loud ) , c );
}
}
bool broad  = f . mat == 13 && f . glow > 0.01;
float big  = clamp ( ( 0.45 - f . detail ) / 0.25 , 0.0 , 1.0 );
float curve  = broad ? length ( f . n . xy ) : 0.0;
bool gone  = false;
bool mist  = broad && uMode == 1;
bool k32_ = k23_ && ( broad );
{
flow = pick_( k32_ , pick_( curve > 0.20 + 0.20 * r2 . w , atan ( f . n . x , - f . n . y ) , - 0.62 + 0.16 * even ( r0 . w ) ) , flow );
size = pick_( k32_ , mix ( vec2 ( 34.0 , 12.0 ) , vec2 ( 98.0 , 27.0 ) , big ) , size );
amt = pick_( k32_ , uMode == 1 ? vec3 ( 0.010 , 0.007 , 0.10 ) : vec3 ( 0.040 , 0.020 , 0.30 ) , amt );
wander = pick_( k32_ , 0.10 , wander );
gone = pick_( k32_ , r2 . z > ( uPass == 1 ? mix ( 0.80 , 0.34 , big ) : uPass == 2 ? mix ( 0.20 , 0.07 , big ) : uPass == 3 ? 0.05 : 0.0 ) , gone );
}
bool k33_ = k23_ && ( f . mat == 5 || f . mat == 6 || f . mat == 10 );
{
size = pick_( k33_ , vec2 ( 38.0 , 10.0 ) , size );
flow = pick_( k33_ , f . mat == 10 ? flow : 0.03 , flow );
}
bool plank  = f . mat == 10 && f . glow > 0.01 && f . glow < 0.03;
bool k34_ = k23_ && ( plank );
{
size = pick_( k34_ , vec2 ( 74.0 , 13.0 ) , size );
amt = pick_( k34_ , uPlace == 4 ? vec3 ( 0.030 , 0.014 , 0.14 ) : vec3 ( 0.045 , 0.020 , 0.26 ) , amt );
wander = pick_( k34_ , 0.06 , wander );
gone = pick_( k34_ , r2 . z > ( uPass == 1 ? 0.62 : uPass == 2 || uPass == 3 ? 0.20 : 1.0 ) , gone );
bool k35_ = k34_ && ( uPass != 5 );
{
float k  = uPlace == 4 ? 0.35 : 1.0;
bool k36_ = k35_ && ( r1 . w > 0.76 );
c = pick_( k36_ , mix ( c , C_cloud , 0.34 * k ) , c );
bool k37_ = k35_ && ! k36_;
bool k38_ = k37_ && ( r1 . w < 0.13 );
c = pick_( k38_ , mix ( c , C_shadow , 0.40 * k ) , c );
}
}
bool k39_ = k23_ && ( f . mat == 10 && ! plank && uPlace != 4 && f . bulge < 0.3 && f . detail < 0.7 );
{
float moss  = vnoise ( f . p * vec2 ( 0.018 , 0.030 ) , 55u );
float sunny  = uMode == 1 ? 0.3 : 1.0;
size = pick_( k39_ , vec2 ( 31.0 , 9.5 ) , size );
amt = pick_( k39_ , vec3 ( 0.060 , 0.028 , 0.32 ) , amt );
wander = pick_( k39_ , 0.36 , wander );
c = pick_( k39_ , mix ( c , C_shadow + vec3 ( 0.10 , 0.02 , 0.0 ) , 0.38 * sunny * smoothstep ( 0.54 , 0.74 , moss ) ) , c );
c = pick_( k39_ , mix ( c , C_pollen , 0.22 * sunny * fall ( 0.44 , 0.26 , moss ) ) , c );
bool k40_ = k39_ && ( uPass != 5 );
{
bool k41_ = k40_ && ( r1 . w > 0.84 );
c = pick_( k41_ , mix ( c , C_shadow + vec3 ( 0.18 , 0.0 , 0.0 ) , 0.50 * sunny ) , c );
bool k42_ = k40_ && ! k41_;
bool k43_ = k42_ && ( r1 . w < 0.10 );
c = pick_( k43_ , mix ( c , C_petal , 0.45 * sunny ) , c );
bool k44_ = k42_ && ! k43_;
bool k45_ = k44_ && ( r1 . w < 0.16 );
c = pick_( k45_ , mix ( c , C_foliageLight , 0.40 * sunny ) , c );
}
}
bool k46_ = k23_ && ( f . mat == 10 && ! plank && uPlace == 4 && f . p . y > uHorizon - 4.0 && f . bulge < 0.05 );
{
float w  = lucky ( vec2 ( f . p . x * 0.010 , f . p . y * 0.030 ) , 56u );
float e  = vnoise ( vec2 ( f . p . x * 0.020 , f . p . y * 0.050 ) , 57u );
c = pick_( k46_ , mix ( c , C_petal , 0.16 + 0.22 * fall ( 900.0 , 100.0 , f . p . x ) ) , c );
c = pick_( k46_ , mix ( c , C_shadow , 0.24 * smoothstep ( 0.3 , 1.0 , ( f . p . x * 0.6 + ( f . p . y - uHorizon ) ) / 900.0 ) ) , c );
bool k47_ = and_( k46_ , and_( uPass != 5 , r1 . w < 0.10 * smoothstep ( 0.42 , 0.66 , e ) ) );
c = pick_( k47_ , mix ( c , mix ( C_foliageDark , C_waterDeep , 0.45 ) , 0.36 ) , c );
bool k48_ = k46_ && ! k47_;
bool k49_ = and_( k48_ , and_( uPass != 5 , r1 . w > 1.0 - 0.34 * fall ( 0.50 , 0.30 , w ) ) );
c = pick_( k49_ , mix ( c , C_petal , 0.6 ) , c );
bool k50_ = k48_ && ! k49_;
c = pick_( k50_ , mix ( c , C_shadow , 0.20 * w ) , c );
size = pick_( k46_ , vec2 ( 33.0 , 9.5 ) , size );
flow = pick_( k46_ , 0.22 * even ( w ) , flow );
amt = pick_( k46_ , vec3 ( 0.045 , 0.02 , 0.20 ) , amt );
}
bool k51_ = k23_ && ( f . mat == 14 );
{
size = pick_( k51_ , vec2 ( 32.0 , 11.0 ) , size );
amt = pick_( k51_ , vec3 ( 0.050 , 0.024 , 0.28 ) , amt );
wander = pick_( k51_ , 0.35 , wander );
c . x = pick_( k51_ , c . x + ( even ( r2 . w ) * 0.02 ) , c . x );
}
bool k52_ = k23_ && ( f . mat == 15 );
{
size = pick_( k52_ , vec2 ( 24.0 , 6.0 ) , size );
bool k53_ = k52_ && ( f . detail < 0.65 );
flow = pick_( k53_ , 0.05 , flow );
amt = pick_( k52_ , vec3 ( 0.05 , 0.014 , 0.25 ) , amt );
}
t . ang = pick_( k23_ , flow + even ( r2 . x ) * wander , t . ang );
t . bend = pick_( k23_ , 0.32 * smoothstep ( 0.10 , 0.45 , curve ) + even ( r2 . y ) * ( broad ? 0.06 : 0.2 ) , t . bend );
bool skin  = f . mat == 11;
bool k54_ = k23_ && ( uPass == 5 );
{
c . x = pick_( k54_ , c . x - ( skin || mist ? 0.012 : 0.045 ) , c . x );
c = pick_( k54_ , broken ( c , amt * 0.6 , r1 ) , c );
t . len = pick_( k54_ , 38.0 * mix ( 1.0 , 0.74 , small ) , t . len );
t . wid = pick_( k54_ , 22.0 * mix ( 1.0 , 0.80 , small ) , t . wid );
t . lab = pick_( k54_ , c , t . lab );
t . lab2 = pick_( k54_ , c + vec3 ( 0.03 , 0.0 , 0.0 ) , t . lab2 );
t . brush = pick_( k54_ , pick ( TOUCH , r1 . w ) , t . brush );
t . dry = pick_( k54_ , 0.2 , t . dry );
t . height = pick_( k54_ , 0.3 , t . height );
bool k55_ = k54_ && ( f . mat != 15 );
rim = pick_( k55_ , 11.0 , rim );
slack = pick_( k54_ , 2.0 , slack );
live_ = live_ && ! k54_;
bool k56_ = k54_ && live_;
}
bool k57_ = k23_ && live_;
c = broken ( c , amt , r1 );
t . len = pick_( k57_ , size . x * mix ( 0.6 , 1.4 , r0 . z ) * mix ( 1.0 , 0.42 , small ) , t . len );
t . wid = pick_( k57_ , size . y * mix ( 0.7 , 1.3 , r0 . w ) * mix ( 1.0 , 0.55 , small ) , t . wid );
t . brush = pick_( k57_ , pick ( r1 . w < 0.75 ? TOUCH : DRAG , r2 . w ) , t . brush );
t . dry = pick_( k57_ , skin ? 0.42 : 0.60 , t . dry );
t . height = pick_( k57_ , skin ? 0.7 : 0.9 , t . height );
bool k58_ = k57_ && ( f . mat == 15 );
c = pick_( k58_ , mix ( c , C_shadow + vec3 ( uMode == 0 ? - 0.05 : 0.0 , 0.0 , 0.0 ) , uMode == 0 ? 0.30 + 0.35 * r1 . w : uMode == 2 ? 0.45 + 0.35 * r1 . w : 0.35 * r1 . w ) , c );
bool worn  = f . mat == 12;
bool k59_ = k57_ && ( uPass == 2 );
{
bool k60_ = k59_ && ( r2 . z > ( plain ? 0.30 : worn ? 0.24 : 0.45 ) );
{
t . alpha = pick_( k60_ , 0.0 , t . alpha );
live_ = live_ && ! k60_;
bool k61_ = k60_ && live_;
}
bool k62_ = k59_ && live_;
c . x = pick_( k62_ , c . x + ( mist ? 0.006 : ( skin || plain ? 0.012 : 0.03 ) + 0.05 * max ( L , 0.0 ) ) , c . x );
bool k63_ = k62_ && ( ! worn );
{
t . len = pick_( k63_ , t . len * ( 0.75 ) , t . len );
t . wid = pick_( k63_ , t . wid * ( 0.72 ) , t . wid );
}
bool k64_ = k62_ && ( r2 . w < ( plain ? 0.05 : 0.10 ) && ! skin );
c = pick_( k64_ , mix ( c , r2 . x < 0.5 ? C_petal : C_waterLight , ( plain ? 0.28 : 0.45 ) * smoothstep ( 0.15 , 0.55 , c . x ) ) , c );
}
bool k65_ = k57_ && live_;
bool k66_ = k65_ && ( uPass == 3 );
{
bool k67_ = and_( k66_ , r2 . z > ( plain ? 0.12 : worn ? 0.10 : 0.24 ) * smoothstep ( - 0.6 , 0.1 , L ) );
{
t . alpha = pick_( k67_ , 0.0 , t . alpha );
live_ = live_ && ! k67_;
bool k68_ = k67_ && live_;
}
bool k69_ = k66_ && live_;
c = pick_( k69_ , c + ( vec3 ( mist ? 0.022 : skin ? 0.045 : worn ? 0.05 : 0.075 , 0.0 , mist ? 0.003 : 0.015 ) ) , c );
t . brush = pick_( k69_ , pick ( DRAG , r2 . w ) , t . brush );
t . dry = pick_( k69_ , 0.95 , t . dry );
t . wid = pick_( k69_ , t . wid * ( 0.8 ) , t . wid );
}
bool k70_ = k65_ && live_;
bool k71_ = k70_ && ( uPass == 4 );
{
bool k72_ = k71_ && ( f . detail < ( skin ? 0.75 : 0.45 ) || worn || plank && uPlace == 4 );
{
t . alpha = pick_( k72_ , 0.0 , t . alpha );
live_ = live_ && ! k72_;
bool k73_ = k72_ && live_;
}
bool k74_ = k71_ && live_;
t . len = pick_( k74_ , mix ( 12.0 , 6.0 , small ) , t . len );
t . wid = pick_( k74_ , mix ( 5.0 , 3.2 , small ) , t . wid );
t . dry = pick_( k74_ , 0.2 , t . dry );
t . brush = pick_( k74_ , pick ( TOUCH , r2 . w ) , t . brush );
c = pick_( k74_ , f . lab , c );
c = pick_( k74_ , broken ( c , amt * 0.55 , r1 ) , c );
}
bool k75_ = k70_ && live_;
bool k76_ = k75_ && ( broad );
{
t . wid = pick_( k76_ , max ( t . wid , 7.0 ) , t . wid );
t . dry = pick_( k76_ , 0.34 , t . dry );
}
bool k77_ = k75_ && ( gone );
t . alpha = pick_( k77_ , 0.0 , t . alpha );
bool k78_ = k75_ && ( f . detail < 0.8 && f . mat != 15 && uPass != 4 );
rim = pick_( k78_ , broad ? mix ( 9.0 , 17.0 , big ) : 8.0 , rim );
t . lab = pick_( k75_ , c , t . lab );
t . lab2 = pick_( k75_ , c + vec3 ( mist ? 0.015 : 0.04 , 0.0 , mist ? 0.002 : 0.008 ) , t . lab2 );
slack = pick_( k75_ , r2 . y < 0.5 || f . detail > 0.6 || broad ? 1.0 : 5.0 , slack );
}
void wall ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
vec3 c  = f . lab;
float n  = vnoise ( f . p * 0.006 + 4.0 + uTime * vec2 ( 0.010 , 0.004 ) , 35u );
c = mix ( c , C_skyHigh , 0.26 * smoothstep ( 0.4 , 0.8 , n ) );
c = mix ( c , C_foliage , 0.18 * fall ( 0.55 , 0.2 , n ) );
c . yz *= 0.82;
bool k1_ = uMode == 2;
{
float ember  = smoothstep ( - 0.10 , 0.95 , ( uKey . x < 0.0 ? 1.0 : - 1.0 ) * ( f . p . x - 500.0 ) / 500.0 + 0.50 * ( n - 0.5 ) + 0.30 * ( f . p . y / 800.0 - 0.5 ) );
c = pick_( k1_ , mix ( c , vec3 ( 0.700 , 0.052 , 0.076 ) , 0.66 * ember * ( 1.0 - 0.8 * uNight ) ) , c );
}
t . ang = 1.15 + even ( vnoise ( f . p * 0.0042 , 36u ) ) * 0.6 + even ( r2 . x ) * 0.75;
t . bend = even ( r2 . y ) * 0.30;
bool k2_ = uPass == 0;
{
c . x = pick_( k2_ , c . x - ( 0.03 ) , c . x );
c = pick_( k2_ , broken ( c , vec3 ( 0.022 , 0.008 , 0.12 ) , r1 ) , c );
t . lab = pick_( k2_ , c , t . lab );
t . lab2 = pick_( k2_ , c + vec3 ( 0.02 , 0.0 , 0.0 ) , t . lab2 );
t . len = pick_( k2_ , 84.0 , t . len );
t . wid = pick_( k2_ , 27.0 , t . wid );
t . brush = pick_( k2_ , pick ( SCRUB , r1 . w ) , t . brush );
t . dry = pick_( k2_ , 0.4 , t . dry );
t . height = pick_( k2_ , 0.22 , t . height );
live_ = live_ && ! k2_;
bool k3_ = k2_ && live_;
}
bool k4_ = live_;
bool k5_ = k4_ && ( r2 . z > ( uPass == 1 ? 0.25 : uPass == 2 ? 0.10 : 0.05 ) || uPass > 3 );
{
t . alpha = pick_( k5_ , 0.0 , t . alpha );
live_ = live_ && ! k5_;
bool k6_ = k5_ && live_;
}
bool k7_ = k4_ && live_;
c = broken ( c , vec3 ( 0.042 , 0.012 , 0.30 ) , r1 );
bool k8_ = k7_ && ( uPass > 1 );
c . x = pick_( k8_ , c . x + ( 0.015 ) , c . x );
t . len = pick_( k7_ , mix ( 54.0 , 116.0 , r0 . z ) , t . len );
t . wid = pick_( k7_ , mix ( 13.0 , 25.0 , r0 . w ) , t . wid );
bool k9_ = k7_ && ( uPass > 1 );
{
t . len = pick_( k9_ , t . len * ( 0.6 ) , t . len );
t . wid = pick_( k9_ , t . wid * ( 0.45 ) , t . wid );
}
float life  = fract ( uTime / ( 18.0 + 12.0 * r2 . w ) + r1 . w * 7.0 );
t . p = pick_( k7_ , t . p + ( ( life - 0.5 ) * 7.0 * vec2 ( cos ( t . ang ) , sin ( t . ang ) ) ) , t . p );
t . lab = pick_( k7_ , c , t . lab );
t . lab2 = pick_( k7_ , c + vec3 ( 0.020 , 0.0 , 0.003 ) , t . lab2 );
t . brush = pick_( k7_ , pick ( SCRUB , r2 . w ) , t . brush );
t . alpha = pick_( k7_ , 0.9 * smoothstep ( 0.0 , 0.25 , life ) * fall ( 1.0 , 0.75 , life ) , t . alpha );
t . dry = pick_( k7_ , 0.66 , t . dry );
t . height = pick_( k7_ , 0.3 , t . height );
bool k10_ = k7_ && ( uFaces > 0 );
{
vec4 h  = headAt ( f . p );
bool k11_ = k10_ && ( distance ( f . p , h . xy ) < h . z * 0.62 + 60.0 );
slack = pick_( k11_ , 5.0 , slack );
}
}
void light ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
vec3 c  = f . lab;
t . ang = - 0.5 + even ( r2 . x ) * 0.7;
t . bend = even ( r2 . y ) * 0.4;
float big  = 0.0;
float out_  = 0.0;
for ( int i = 0 ; i < uLightCount ; i ++ ) {
vec4 l  = uLights [ i ];
vec2 d  = f . p - l . xy;
bool k1_ = length ( d ) > l . z * ( l . w > 1.5 ? 2.2 : 1.5 );
if ( k1_ ) continue;
bool k2_ = uWetSun > 0 && l . w < 0.5 && length ( d ) < l . z * 1.4;
{
t . alpha = pick_( k2_ , 0.0 , t . alpha );
if ( k2_ ) return ;
}
bool k3_ = l . w > 0.5;
{
big = pick_( k3_ , smoothstep ( 38.0 , 95.0 , l . z ) , big );
out_ = pick_( k3_ , min ( length ( d ) / l . z , 1.2 ) * ( l . w > 1.5 ? 0.85 : 1.0 ) , out_ );
t . ang = pick_( k3_ , mix ( t . ang , angle ( l . w < 1.5 ? vec2 ( - d . y , d . x ) : d ) + even ( r2 . x ) * 0.7 , step ( 0.01 , big ) ) , t . ang );
}
}
c = broken ( c , mix ( vec3 ( 0.03 , 0.02 , 0.10 ) , vec3 ( 0.08 , 0.05 , 0.42 ) , big ) , r1 );
c . x += 0.02;
float hot  = big * smoothstep ( 0.75 , 0.05 , out_ + even ( r2 . w ) * 0.35 );
float cool_  = big * smoothstep ( 0.45 , 1.0 , out_ + even ( r2 . w ) * 0.4 );
c = mix ( c , vec3 ( 0.93 , - 0.005 , 0.055 ) , 0.55 * hot );
c = mix ( c , vec3 ( c . x - 0.10 , mix ( c . yz , vec2 ( - 0.01 , - 0.09 ) , 0.45 ) ) , cool_ );
bool k4_ = uPass == 5;
{
t . len = pick_( k4_ , 22.0 , t . len );
t . wid = pick_( k4_ , 11.0 , t . wid );
t . dry = pick_( k4_ , 0.2 , t . dry );
t . height = pick_( k4_ , 0.5 , t . height );
t . brush = pick_( k4_ , pick ( TOUCH , r1 . w ) , t . brush );
t . lab = pick_( k4_ , c , t . lab );
t . lab2 = pick_( k4_ , c , t . lab2 );
rim = pick_( k4_ , 9.0 , rim );
slack = pick_( k4_ , 1.0 , slack );
if ( k4_ ) return ;
}
bool k5_ = uPass > 1 && r2 . z > 0.5 || uPass == 4;
{
t . alpha = pick_( k5_ , 0.0 , t . alpha );
if ( k5_ ) return ;
}
t . len = mix ( 10.0 , 22.0 , r0 . z ) * ( 1.0 + 0.9 * big );
t . wid = mix ( 5.0 , 9.0 , r0 . w ) * ( 1.0 + 0.6 * big );
t . lab = c;
t . lab2 = c + vec3 ( 0.03 , 0.0 , 0.01 );
t . brush = pick ( TOUCH , r2 . w );
t . dry = 0.3;
t . height = 1.2;
rim = 8.0;
slack = r2 . y < 0.7 ? 0.0 : 3.0 + 8.0 * big;
}
void hand ( inout Touch t , Field f , vec4 r0 , vec4 r1 , vec4 r2 ) {
bool live_ = true;
bool wide  = f . mat <= 2 || f . mat == 4;
bool k1_ = uPass == 0 && ! wide || uPass == 5 && wide;
{
t . alpha = pick_( k1_ , 0.0 , t . alpha );
live_ = live_ && ! k1_;
bool k2_ = k1_ && live_;
}
bool k3_ = live_;
mood = pick_( k3_ , moodAt ( f . p ) , mood );
bool k4_ = k3_ && ( f . mat == 4 );
if ( k4_ ) water ( t , f , r0 , r1 , r2 );
bool k5_ = k3_ && ! k4_;
bool k6_ = k5_ && ( f . mat == 1 || f . mat == 2 );
if ( k6_ ) sky ( t , f , r0 , r1 , r2 );
bool k7_ = k5_ && ! k6_;
bool k8_ = k7_ && ( f . mat == 0 );
if ( k8_ ) wall ( t , f , r0 , r1 , r2 );
bool k9_ = k7_ && ! k8_;
bool k10_ = k9_ && ( f . mat == 3 );
if ( k10_ ) light ( t , f , r0 , r1 , r2 );
bool k11_ = k9_ && ! k10_;
bool k12_ = k11_ && ( f . mat == 7 );
if ( k12_ ) leaves ( t , f , r0 , r1 , r2 );
bool k13_ = k11_ && ! k12_;
bool k14_ = k13_ && ( f . mat == 5 || f . mat == 6 );
if ( k14_ ) meadow ( t , f , r0 , r1 , r2 );
bool k15_ = k13_ && ! k14_;
if ( k15_ ) things ( t , f , r0 , r1 , r2 );
bool k16_ = k3_ && ( t . alpha == 0.0 );
live_ = live_ && ! k16_;
bool k17_ = k3_ && live_;
bool k18_ = k17_ && ( rim > 0.0 );
if ( k18_ ) alongRim ( t , f , rim , r2 . x );
bool k19_ = k17_ && ( slack >= 0.0 );
if ( k19_ ) stayIn ( t , f . part , slack );
bool k20_ = k17_ && ( f . mat == 12 && f . glow > 0.01 && uPass != 5 );
t . p . x = pick_( k20_ , t . p . x + ( sway ( f . p ) ) , t . p . x );
bool k21_ = k17_ && ( uMode == 0 && f . mat > 4 && f . mat != 6 );
{
float day  = 1.0 - uNight;
bool k22_ = k21_ && ( uPass == 5 );
{
vec3 u  = f . mat == 7 && f . glow < 0.01 ? C_waterDeep : f . mat >= 8 && f . mat <= 11 ? C_shadow : f . lab;
t . lab . yz = pick_( k22_ , mix ( t . lab . yz , u . yz , 0.35 ) , t . lab . yz );
t . lab2 . yz = pick_( k22_ , mix ( t . lab2 . yz , u . yz , 0.35 ) , t . lab2 . yz );
}
bool k23_ = k21_ && ( f . mat == 7 && f . glow < 0.01 );
day = pick_( k23_ , day * ( 0.65 ) , day );
t . lab . x = pick_( k21_ , mix ( t . lab . x , key_ ( t . lab . x ) , day ) , t . lab . x );
t . lab2 . x = pick_( k21_ , mix ( t . lab2 . x , key_ ( t . lab2 . x ) , day ) , t . lab2 . x );
}
bool k24_ = k17_ && ( uMode == 2 && f . mat >= 7 && f . mat <= 13 && f . mat != 11 && ( f . glow < 0.01 || f . mat == 12 || ( f . mat == 13 || f . mat == 10 ) && f . glow < 0.02 ) );
{
float L  = lit ( f . n );
float k  = fract ( r1 . w * 7.13 );
vec3 to  = uPass == 5 ? vec3 ( 0.0 , 0.085 , 0.062 ) : L < 0.12 ? ( k < 0.5 ? vec3 ( - 0.02 , - 0.012 , - 0.110 ) : vec3 ( - 0.01 , 0.046 , - 0.080 ) ) : vec3 ( 0.02 , 0.080 , 0.072 );
float much  = ( uPass == 5 ? 0.40 : k < 0.36 ? 0.42 : 0.0 ) * ( 1.0 - 0.5 * uNight ) * ( f . bulge < 0.05 && f . detail < 0.45 ? 0.35 : 1.0 );
t . lab = pick_( k24_ , vec3 ( t . lab . x + to . x , mix ( t . lab . yz , to . yz , much ) ) , t . lab );
t . lab2 = pick_( k24_ , vec3 ( t . lab2 . x + to . x , mix ( t . lab2 . yz , to . yz , much ) ) , t . lab2 );
t . lab . x = pick_( k24_ , mix ( t . lab . x , 0.62 + ( t . lab . x - 0.70 ) * 1.18 , 1.0 - uNight ) , t . lab . x );
t . lab2 . x = pick_( k24_ , mix ( t . lab2 . x , 0.62 + ( t . lab2 . x - 0.70 ) * 1.18 , 1.0 - uNight ) , t . lab2 . x );
}
}
void plan_ ( ) {
bool live_ = true;
ivec2 at  = ivec2 ( gl_FragCoord . xy );
uint total  = uint ( uGrid . x * uGrid . y );
uint inst  = uint ( ( at . y - uRow ) * 256 + at . x );
o3 = vec4 ( 0.0 );
o2 = o3;
o1 = o2;
o0 = o1;
bool k1_ = inst >= total;
live_ = live_ && ! k1_;
bool k2_ = live_;
uint n  = ( inst * uStride + uSalt ) % total;
uint key  = n * 3u + uSalt * 7919u;
vec4 r0  = rnd4 ( key );
vec4 r1  = rnd4 ( key ^ 0x5bd1e995u );
vec4 r2  = rnd4 ( key ^ 0x9e3779b9u );
vec2 cell  = ( vec2 ( float ( n % uint ( uGrid . x ) ) , float ( n / uint ( uGrid . x ) ) ) + 0.5 ) / vec2 ( uGrid ) * BOARD;
Field f ;
f . p = cell + ( r0 . xy - 0.5 ) * uJitter / vec2 ( uGrid ) * BOARD;
vec4 id  = idAt ( f . p );
vec2 q  = clamp ( f . p , vec2 ( 0.0 ) , BOARD ) / BOARD;
f . mat = int ( id . r * 255.0 + 0.5 );
f . part = int ( id . g * 255.0 + 0.5 );
f . glow = id . a;
f . lab = colourAt ( f . p , f . mat <= 1 || f . mat == 4 ? 0.0 : uLod );
vec4 fl  = textureLod ( uFlow , q , 0.0 );
f . dir = half_ ( fl . xy );
f . conf = fl . z;
vec4 fo  = textureLod ( uForm , q , 0.0 );
f . n = vec3 ( fo . xy , sqrt ( max ( 1.0 - dot ( fo . xy , fo . xy ) , 0.02 ) ) );
f . h = fo . z;
f . bulge = fo . w;
f . detail = textureLod ( uGuide , q , 0.0 ) . a;
Touch t ;
t . p = f . p;
t . bend = 0.0;
t . ang = t . bend;
t . len = uSize . x;
t . wid = uSize . y;
t . lab2 = f . lab;
t . lab = t . lab2;
t . alpha = 1.0;
t . dry = 0.4;
t . height = 1.0;
t . brush = 0.0;
if ( k2_ ) hand ( t , f , r0 , r1 , r2 );
bool k3_ = k2_ && ( t . alpha < 0.02 || t . len < 0.5 || t . wid < 0.3 );
live_ = live_ && ! k3_;
bool k4_ = k2_ && live_;
o0 = pick_( k4_ , vec4 ( t . p - cell , r2 . w < 0.5 ? - t . len : t . len , r2 . z < 0.5 ? - t . wid : t . wid ) , o0 );
o1 = pick_( k4_ , vec4 ( fromLab ( t . lab ) , t . alpha ) , o1 );
o2 = pick_( k4_ , vec4 ( fromLab ( t . lab2 ) , t . height ) , o2 );
o3 = pick_( k4_ , vec4 ( t . ang , t . bend , t . brush , t . dry ) , o3 );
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
