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
uniform float uTime , uNight , uHorizon , uSeed , uImagination ; uniform vec3 uKey ; uniform vec4 uLights [ 12 ] ; uniform int uLightCount ; in vec2 uv ; in vec2 p ; out vec4 o ; uniform sampler2D uPaint , uRelief ; uniform vec2 uPx ; uniform float uUnit ; uniform sampler2D uAlbedo , uFlow , uForm , uIds ; float weave ( vec2 q , float pitch ) {
q /= pitch;
q += 0.12 * vec2 ( vnoise ( q * 0.31 , 5u ) , vnoise ( q * 0.31 , 6u ) );
vec2 c  = floor ( q );
vec2 f  = abs ( fract ( q ) - 0.5 ) * 2.0;
float over  = mod ( c . x + c . y , 2.0 );
return ( over > 0.5 ? ( 1.0 - f . y * f . y ) * ( 0.55 + 0.45 * f . x ) : ( 1.0 - f . x * f . x ) * ( 0.55 + 0.45 * f . y ) ) * 2.0 - 1.0;
}
float fine ( float size ) {
return smoothstep ( 0.35 , 0.9 , size / max ( uUnit , 1e-3 ) / 2.5 );
}
vec2 relief ( vec2 q , float px ) {
vec2 e  = uPx * px;
return vec2 ( texture ( uRelief , q + vec2 ( e . x , 0 ) ) . r - texture ( uRelief , q - vec2 ( e . x , 0 ) ) . r , texture ( uRelief , q + vec2 ( 0 , e . y ) ) . r - texture ( uRelief , q - vec2 ( 0 , e . y ) ) . r ) / ( 2.0 * px );
}
vec2 rake ( vec2 g , float strength , float shine ) {
vec3 n  = normalize ( vec3 ( - g * strength , 1.0 ) );
vec3 l  = normalize ( vec3 ( - 0.55 , - 0.70 , 0.62 ) );
float d  = max ( dot ( n , l ) , 0.0 ) / l . z;
float s  = pow ( max ( dot ( n , normalize ( l + vec3 ( 0.0 , 0.0 , 1.0 ) ) ) , 0.0 ) , shine );
return vec2 ( d , s );
}
uniform sampler2D uMaps , uTable , uLinen ; uniform float uRake , uWeave , uHairs ; float cracks ( vec2 q , uint s ) {
q += 3.2 * vec2 ( vnoise ( q * 0.12 , s ) , vnoise ( q * 0.12 , s + 1u ) ) + 0.9 * vec2 ( vnoise ( q * 0.7 , s + 2u ) , vnoise ( q * 0.7 , s + 3u ) );
q /= 15.0;
vec2 c  = floor ( q );
vec2 f  = q - c;
float a  = 9.0;
float b  = 9.0;
for ( int y = - 1 ; y <= 1 ; y ++ ) {
for ( int x = - 1 ; x <= 1 ; x ++ ) {
vec2 g  = vec2 ( float ( x ) , float ( y ) );
float h  = hash2 ( ivec2 ( c + g ) , s );
float h2  = hash2 ( ivec2 ( c + g ) , s + 7u );
float d  = length ( g + vec2 ( h , h2 ) - f );
bool k1_ = d < a;
{
b = pick_( k1_ , a , b );
a = pick_( k1_ , d , a );
}
bool k2_ = ! k1_;
bool k3_ = k2_ && ( d < b );
b = pick_( k3_ , d , b );
}
}
return b - a;
}
float grain ( vec2 q , uint s ) {
float n  = vnoise ( q * 0.66 , s + 11u );
float lump  = vnoise ( q * 0.31 , s + 14u );
return 0.72 * n + 0.52 * vnoise ( q * 1.45 , s + 12u ) + 0.4 * lump + 1.1 * smoothstep ( 0.74 , 0.92 , lump ) * n;
}
vec3 streaked ( vec3 c , vec2 dir , uint k , float much ) {
vec2 w  = p + 6.0 * vec2 ( vnoise ( p * 0.026 , k + 70u ) - 0.5 , vnoise ( p * 0.026 , k + 71u ) - 0.5 );
vec2 q  = vec2 ( dot ( w , dir ) , dot ( w , vec2 ( - dir . y , dir . x ) ) );
vec3 v  = toLinear ( c );
float lum  = dot ( v , vec3 ( 0.3 , 0.6 , 0.1 ) );
float t  = 0.50 * ( vnoise ( q * vec2 ( 0.085 , 0.82 ) , k + 72u ) - 0.5 ) * fine ( 1.2 ) + 0.44 * ( vnoise ( q * vec2 ( 0.050 , 0.36 ) , k + 73u ) - 0.5 ) * fine ( 2.4 ) + 0.20 * ( vnoise ( q * vec2 ( 0.022 , 0.13 ) , k + 74u ) - 0.5 );
float dry  = smoothstep ( 0.52 , 0.72 , vnoise ( p * vec2 ( 0.019 , 0.023 ) , k + 75u ) );
float fleck  = smoothstep ( 0.60 , 0.80 , vnoise ( q * vec2 ( 0.11 , 0.62 ) , k + 76u ) ) * dry * fine ( 1.6 );
return toSRGB ( clamp ( v * ( 1.0 + much * ( 0.35 + 0.65 * smoothstep ( 0.01 , 0.16 , lum ) ) * ( 0.62 * t * ( 0.45 + 0.9 * dry ) + 0.13 * fleck ) ) , 0.0 , 1.0 ) );
}
void main ( ) {
vec3 c  = texture ( uPaint , uv ) . rgb;
vec2 h  = texture ( uRelief , uv ) . rg;
vec2 g  = relief ( uv , 1.0 ) / uUnit;
vec2 m  = texelFetch ( uMaps , ivec2 ( uv * vec2 ( textureSize ( uMaps , 0 ) ) ) , 0 ) . rg;
int id  = int ( m . x + 0.5 );
vec4 row  = texelFetch ( uTable , ivec2 ( id , 4 ) , 0 );
vec4 cloth  = texture ( uLinen , uv );
int skin  = int ( row . z + 0.5 );
uint k  = uint ( texelFetch ( uTable , ivec2 ( id , 2 ) , 0 ) . a * 4096.0 );
float thin  = 1.0 - smoothstep ( 0.15 , 0.55 , h . x );
float bare  = 1.0 - smoothstep ( 0.34 , 0.41 , h . g );
float film  = 0.0;
bool k1_ = skin == 3;
{
float e  = max ( uUnit , 0.45 );
float g0  = grain ( p , k );
g = pick_( k1_ , g + ( 1.15 * fine ( 1.5 ) * bare * vec2 ( grain ( p + vec2 ( e , 0.0 ) , k ) - g0 , grain ( p + vec2 ( 0.0 , e ) , k ) - g0 ) / e ) , g );
c = pick_( k1_ , c * ( 1.0 - 0.14 * bare * fine ( 1.5 ) * smoothstep ( 0.80 , 0.92 , vnoise ( p * 0.46 + 77.0 , k + 13u ) ) ) , c );
}
bool k2_ = ! k1_;
bool k3_ = k2_ && ( skin == 1 );
{
float w1  = vnoise ( p * vec2 ( 0.035 , 0.11 ) + 3.0 , k + 31u );
float w2  = vnoise ( p * vec2 ( 0.09 , 0.34 ) + 9.0 , k + 32u );
film = pick_( k3_ , 0.55 * bare * ( w1 * w1 * 2.2 + w2 * w2 * 0.8 ) * smoothstep ( 0.40 , 0.70 , vnoise ( p * 0.017 , k + 33u ) ) , film );
thin = pick_( k3_ , thin * ( mix ( 1.0 , 0.25 , bare ) ) , thin );
h . g = pick_( k3_ , mix ( h . g , 0.75 , bare ) , h . g );
c = pick_( k3_ , streaked ( c , row . xy , k , 0.8 ) , c );
}
bool k4_ = k2_ && ! k3_;
bool k5_ = k4_ && ( skin == 2 );
{
float e  = cracks ( p * 0.45 , k );
float line  = ( 1.0 - smoothstep ( 0.008 , 0.034 , e ) ) * smoothstep ( 0.30 , 0.55 , vnoise ( p * 0.02 , k + 5u ) + 0.12 ) * fine ( 1.0 ) * bare;
c = pick_( k5_ , mix ( c , c * 0.55 , line * 0.6 ) , c );
film = pick_( k5_ , - 0.10 * line , film );
}
bool k6_ = k4_ && ! k5_;
bool k7_ = k6_ && ( uHairs < 0.0 );
{
vec2 w  = p + 4.0 * vec2 ( vnoise ( p * 0.031 , k + 59u ) , vnoise ( p * 0.031 , k + 60u ) );
vec2 q  = vec2 ( dot ( w , row . xy ) , dot ( w , vec2 ( - row . y , row . x ) ) );
float broad  = vnoise ( q * vec2 ( 0.040 , 0.070 ) , k + 61u ) - 0.5;
float touch  = vnoise ( q * vec2 ( 0.095 , 0.30 ) , k + 62u ) - 0.5;
float hair  = vnoise ( q * vec2 ( 0.13 , 0.92 ) , k + 63u ) - 0.5;
float warm  = vnoise ( q * vec2 ( 0.020 , 0.035 ) + 31.0 , k + 64u ) - 0.5;
c = pick_( k7_ , toSRGB ( clamp ( toLinear ( c ) * ( 1.0 + 0.22 * broad + 0.28 * touch * fine ( 2.6 ) + 0.30 * hair * fine ( 1.2 ) * ( 0.35 + 1.3 * smoothstep ( 0.35 , 0.7 , vnoise ( p * 0.06 , k + 65u ) ) ) ) * ( 1.0 + vec3 ( 0.05 , 0.0 , - 0.06 ) * warm ) , 0.0 , 1.0 ) ) , c );
}
bool k8_ = k6_ && ! k7_;
bool k9_ = k8_ && ( uHairs > 0.0 );
{
vec2 q  = vec2 ( dot ( p , row . xy ) , dot ( p , vec2 ( - row . y , row . x ) ) );
q . y += 5.0 * ( vnoise ( q * vec2 ( 0.012 , 0.02 ) , k + 21u ) - 0.5 );
film = pick_( k9_ , uHairs * bare * ( 0.6 * vnoise ( q * vec2 ( 0.035 , 0.75 ) , k + 41u ) * fine ( 1.4 ) + 0.5 * vnoise ( q * vec2 ( 0.022 , 0.30 ) , k + 42u ) ) * ( 0.45 + 0.9 * smoothstep ( 0.35 , 0.65 , vnoise ( p * 0.012 , k + 43u ) ) ) , film );
c = pick_( k9_ , streaked ( c , row . xy , k , bare ) , c );
}
g += step ( fwidth ( m . x ) , 0.01 ) * vec2 ( dFdx ( film ) , dFdy ( film ) ) / max ( uUnit , 0.2 );
g += uWeave * ( 0.35 + 0.65 * thin ) * 0.4 * ( cloth . rg - 0.5 );
vec2 l  = rake ( g , uRake , 18.0 );
c = toLinear ( c );
c *= mix ( 1.0 , l . x , 0.75 );
c += h . y * 0.040 * l . y;
c *= 1.0 + 0.05 * uWeave * thin * ( cloth . a - 0.5 );
o = vec4 ( toSRGB ( c ) , 1.0 );
}
