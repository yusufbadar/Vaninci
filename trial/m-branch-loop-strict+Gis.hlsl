struct PS_INPUT
{
    float4 dx_Position : SV_Position;
    float4 gl_Position : TEXCOORD0;
    float4 gl_FragCoord : TEXCOORD1;
};

#pragma warning( disable: 3081 3556 3557 3571 )
struct _sField_0
{
    float2 _up;
    float3 _ulab;
    float2 _udir;
    float _uconf;
    float3 _un;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    int _umat;
    int _upart;
};
#pragma pack_matrix(row_major)
struct rm__sField_0
{
    float2 _up;
    float3 _ulab;
    float2 _udir;
    float _uconf;
    float3 _un;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    int _umat;
    int _upart;
};
#pragma pack_matrix(column_major)
struct std__sField_0
{
    float2 _up;
    float3 _ulab;
    float2 _udir;
    float _uconf;
    float3 _un;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    int _umat;
    int _upart;
};
#pragma pack_matrix(row_major)
struct std_rm__sField_0
{
    float2 _up;
    float3 _ulab;
    float2 _udir;
    float _uconf;
    float3 _un;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    int _umat;
    int _upart;
};
#pragma pack_matrix(column_major)
struct std_fp__sField_0
{
    float2 _up;
    float pad_0;
    float pad_1;
    float3 _ulab;
    float pad_2;
    float2 _udir;
    float _uconf;
    float pad_3;
    float3 _un;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    int _umat;
    int _upart;
    float pad_4;
    float pad_5;
    float pad_6;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sField_0
{
    float2 _up;
    float pad_7;
    float pad_8;
    float3 _ulab;
    float pad_9;
    float2 _udir;
    float _uconf;
    float pad_10;
    float3 _un;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    int _umat;
    int _upart;
    float pad_11;
    float pad_12;
    float pad_13;
};
#pragma pack_matrix(column_major)
struct _sTouch_0
{
    float2 _up;
    float _uang;
    float _ubend;
    float _ulen;
    float _uwid;
    float3 _ulab;
    float3 _ulab2;
    float _ualpha;
    float _udry;
    float _uheight;
    float _ubrush;
};
#pragma pack_matrix(row_major)
struct rm__sTouch_0
{
    float2 _up;
    float _uang;
    float _ubend;
    float _ulen;
    float _uwid;
    float3 _ulab;
    float3 _ulab2;
    float _ualpha;
    float _udry;
    float _uheight;
    float _ubrush;
};
#pragma pack_matrix(column_major)
struct std__sTouch_0
{
    float2 _up;
    float _uang;
    float _ubend;
    float _ulen;
    float _uwid;
    float3 _ulab;
    float3 _ulab2;
    float _ualpha;
    float _udry;
    float _uheight;
    float _ubrush;
};
#pragma pack_matrix(row_major)
struct std_rm__sTouch_0
{
    float2 _up;
    float _uang;
    float _ubend;
    float _ulen;
    float _uwid;
    float3 _ulab;
    float3 _ulab2;
    float _ualpha;
    float _udry;
    float _uheight;
    float _ubrush;
};
#pragma pack_matrix(column_major)
struct std_fp__sTouch_0
{
    float2 _up;
    float _uang;
    float _ubend;
    float _ulen;
    float _uwid;
    float pad_14;
    float pad_15;
    float3 _ulab;
    float pad_16;
    float3 _ulab2;
    float _ualpha;
    float _udry;
    float _uheight;
    float _ubrush;
    float pad_17;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sTouch_0
{
    float2 _up;
    float _uang;
    float _ubend;
    float _ulen;
    float _uwid;
    float pad_18;
    float pad_19;
    float3 _ulab;
    float pad_20;
    float3 _ulab2;
    float _ualpha;
    float _udry;
    float _uheight;
    float _ubrush;
    float pad_21;
};
#pragma pack_matrix(column_major)
float float_ctor_int(int x0)
{
    return float(x0);
}
float float_ctor_uint(uint x0)
{
    return float(x0);
}
float2 vec2_ctor(float x0, float x1)
{
    return float2(x0, x1);
}
float2 vec2_ctor_int2(int2 x0)
{
    return float2(x0);
}
float3 vec3_ctor(float x0, float x1, float x2)
{
    return float3(x0, x1, x2);
}
float3 vec3_ctor(float x0, float2 x1)
{
    return float3(x0, x1);
}
float3 vec3_ctor(float2 x0, float x1)
{
    return float3(x0, x1);
}
float4 vec4_ctor(float x0, float x1, float x2, float x3)
{
    return float4(x0, x1, x2, x3);
}
float4 vec4_ctor(float2 x0, float x1, float x2)
{
    return float4(x0, x1, x2);
}
float4 vec4_ctor(float3 x0, float x1)
{
    return float4(x0, x1);
}
float4 vec4_ctor_uint4(uint4 x0)
{
    return float4(x0);
}
int int_ctor(float x0)
{
    return int(x0);
}
int2 ivec2_ctor(float2 x0)
{
    return int2(x0);
}
int2 ivec2_ctor_int_int(int x0, int x1)
{
    return int2(x0, x1);
}
uint uint_ctor_int(int x0)
{
    return uint(x0);
}
uint2 uvec2_ctor_int2(int2 x0)
{
    return uint2(x0);
}
uint2 uvec2_ctor_uint_uint(uint x0, uint x1)
{
    return uint2(x0, x1);
}
uint4 uvec4_ctor_uint_uint_uint_uint(uint x0, uint x1, uint x2, uint x3)
{
    return uint4(x0, x1, x2, x3);
}
// Uniforms

uniform float _uuTime : register(c0);
uniform float _uuNight : register(c1);
uniform float _uuHorizon : register(c2);
uniform float3 _uuKey : register(c3);
uniform float4 _uuLights[12] : register(c4);
uniform int _uuLightCount : register(c16);
uniform int2 _uuGrid : register(c17);
uniform uint _uuStride : register(c18);
uniform uint _uuSalt : register(c19);
uniform float2 _uuSize : register(c20);
uniform float _uuJitter : register(c21);
uniform float _uuLod : register(c22);
uniform int _uuPass : register(c23);
uniform int _uuRow : register(c24);
uniform float4 _uuDaub[6] : register(c25);
uniform int _uuDaubs : register(c31);
uniform float3 _uuBehind[6] : register(c32);
uniform float _uuRim : register(c38);
uniform float3 _uuTubes[23] : register(c39);
uniform int _uuPlace : register(c62);
uniform int _uuMode : register(c63);
uniform float _uuCloudy : register(c64);
uniform float _uuStorm : register(c65);
uniform float _uuTurn : register(c66);
uniform float2 _uuSky : register(c67);
uniform float2 _uuLuck : register(c68);
uniform float4 _uuHang[16] : register(c69);
uniform int _uuHangs : register(c85);
uniform float4 _uuFace[12] : register(c86);
uniform int _uuFaces : register(c98);
uniform int _uuWetSun : register(c99);
uniform int _uuQuarter : register(c100);
static const uint _uuAlbedo = 0;
static const uint _uuFlow = 1;
static const uint _uuForm = 2;
static const uint _uuGuide = 3;
static const uint _uuIds = 4;
static const uint _uuMirror = 5;
static const uint _uuInk = 6;
uniform Texture2D<float4> textures2D[7] : register(t0);
uniform SamplerState samplers2D[7] : register(s0);
#ifdef ANGLE_ENABLE_LOOP_FLATTEN
#define LOOP [loop]
#define FLATTEN [flatten]
#else
#define LOOP
#define FLATTEN
#endif
// Varyings

static float4 out_oAll = {0, 0, 0, 0};
static float4 gl_FragCoord = float4(0, 0, 0, 0);

cbuffer DriverConstants : register(b1)
{
    float4 dx_ViewCoords : packoffset(c1);
    float2 dx_FragCoordOffset : packoffset(c3);
    float3 dx_DepthFront : packoffset(c2);
    float2 dx_ViewScale : packoffset(c3.z);
    uint dx_Misc : packoffset(c2.w);
    struct SamplerMetadata
    {
        int baseLevel;
        int wrapModes;
        int2 padding;
        int4 intBorderColor;
    };
    SamplerMetadata samplerMetadata[7] : packoffset(c4);
};

int2 gl_texture2DSize(uint samplerIndex, int lod)
{
    int baseLevel = 0;
    uint width; uint height; uint numberOfLevels;
    textures2D[samplerIndex].GetDimensions(baseLevel, width, height, numberOfLevels);
    width = max(width >> lod, 1);
    height = max(height >> lod, 1);
    return int2(width, height);
}

float4 gl_texture2DLod(uint samplerIndex, float2 t, float lod)
{
    return textures2D[samplerIndex].SampleLevel(samplers2D[samplerIndex], float2(t.x, t.y), lod);
}

float4 gl_texture2DFetch(uint samplerIndex, int2 t, int mip)
{
    return textures2D[samplerIndex].Load(int3(t.x, t.y, mip));
}

#define GL_USES_FRAG_COORD
float atan_emu(float y, float x)
{
    if(x == 0 && y == 0) x = 1;
    return atan2(y, x);
}


;
;
static float4 sc34 = {0, 0, 0, 0};
static float4 sc35 = {0, 0, 0, 0};
static float4 sc36 = {0, 0, 0, 0};
static float4 sc37 = {0, 0, 0, 0};
static float3 sc90 = {0, 0, 0};
static float sc91 = {0.0};
static float sc92 = {-1.0};
float f_ramp_(in float sbbb, in float sbbc, in float sbbd)
{
(sbbd = clamp(((sbbd - sbbb) / (sbbc - sbbb)), 0.0, 1.0));
return ((sbbd * sbbd) * (3.0 - (2.0 * sbbd)));
}
float f_power_(in float sbd7, in float sbd8)
{
return pow(abs(sbd7), sbd8);
}
float3 f_power_(in float3 sbdd, in float3 sbde)
{
return pow(abs(sbdd), sbde);
}
float2 f_unit_(in float2 sbe3)
{
float sbe4 = dot(sbe3, sbe3);
float2 seb1 = {0, 0};
[branch] if ((sbe4 > 0.0))
{
(seb1 = (sbe3 * rsqrt(sbe4)));
}
else
{
(seb1 = float2(0.0, 0.0));
}
return seb1;
}
uint f_pcg_uint(in uint sbec)
{
uint sbed = ((sbec * 747796405) + 2891336453);
uint sbee = (((sbed >> ((sbed >> 28) + 4)) ^ sbed) * 277803737);
return ((sbee >> 22) ^ sbee);
}
float f_u01_uint(in uint sbf0)
{
return (float_ctor_uint((sbf0 >> 8)) / 16777216.0);
}
float4 f_rnd4_uint(in uint sbf2)
{
uint sbf3 = f_pcg_uint(sbf2);
uint sbf4 = f_pcg_uint((sbf3 + 2654435769));
uint sbf5 = f_pcg_uint((sbf4 + 2135587861));
uint sbf6 = f_pcg_uint((sbf5 + 2496678331));
return vec4_ctor(f_u01_uint(sbf3), f_u01_uint(sbf4), f_u01_uint(sbf5), f_u01_uint(sbf6));
}
float f_hash2_int2_uint(in int2 sbf8, in uint sbf9)
{
return f_u01_uint(f_pcg_uint((uint_ctor_int(sbf8.x) + f_pcg_uint((uint_ctor_int(sbf8.y) + f_pcg_uint(sbf9))))));
}
float3 f_toLinear(in float3 sc09)
{
return lerp((sc09 / 12.9200001), f_power_(((sc09 + 0.0549999997) / 1.05499995), float3(2.4000001, 2.4000001, 2.4000001)), step(0.0404499993, sc09));
}
float3 f_toSRGB(in float3 sc0b)
{
(sc0b = clamp(sc0b, 0.0, 1.0));
return lerp((sc0b * 12.9200001), ((1.05499995 * f_power_(sc0b, float3(0.416666657, 0.416666657, 0.416666657))) - 0.0549999997), step(0.00313080009, sc0b));
}
float3 f_toLab(in float3 sc0d)
{
float3 sc0e = f_toLinear(sc0d);
float3 sc0f = vec3_ctor(dot(sc0e, float3(0.412221462, 0.536332548, 0.0514459945)), dot(sc0e, float3(0.211903498, 0.680699527, 0.10739696)), dot(sc0e, float3(0.0883024633, 0.28171885, 0.629978716)));
(sc0f = f_power_(max(sc0f, 0.0), float3(0.333333343, 0.333333343, 0.333333343)));
return vec3_ctor(dot(sc0f, float3(0.210454255, 0.793617785, -0.00407204684)), dot(sc0f, float3(1.9779985, -2.42859221, 0.45059371)), dot(sc0f, float3(0.0259040371, 0.782771766, -0.808675766)));
}
float3 f_fromLab(in float3 sc11)
{
float3 sc12 = vec3_ctor(((sc11.x + (0.396337777 * sc11.y)) + (0.215803757 * sc11.z)), ((sc11.x - (0.105561346 * sc11.y)) - (0.0638541728 * sc11.z)), ((sc11.x - (0.0894841775 * sc11.y)) - (1.29148555 * sc11.z)));
(sc12 = ((sc12 * sc12) * sc12));
return f_toSRGB(vec3_ctor(dot(sc12, float3(4.0767417, -3.3077116, 0.230969936)), dot(sc12, float3(-1.26843798, 2.60975742, -0.341319382)), dot(sc12, float3(-0.00419608643, -0.703418612, 1.70761466))));
}
float3 f_hueShift(in float3 sc14, in float sc15, in float sc16)
{
float sc17 = cos(sc15);
float sc18 = sin(sc15);
return vec3_ctor(sc14.x, (sc16 * vec2_ctor(((sc17 * sc14.y) - (sc18 * sc14.z)), ((sc18 * sc14.y) + (sc17 * sc14.z)))));
}
float2 f_dbl(in float2 sc1a)
{
return vec2_ctor(((sc1a.x * sc1a.x) - (sc1a.y * sc1a.y)), ((2.0 * sc1a.x) * sc1a.y));
}
float2 f_half_(in float2 sc1c)
{
float sc1d = length(sc1c);
[branch] if ((sc1d < 9.99999975e-06))
{
return float2(1.0, 0.0);
}
(sc1c /= sc1d);
float2 seb2 = {0, 0};
[branch] if ((sc1c.x < -0.999499977))
{
(seb2 = float2(0.0, 1.0));
}
else
{
(seb2 = f_unit_(vec2_ctor((1.0 + sc1c.x), sc1c.y)));
}
return seb2;
}
int f_daubAt(in float2 sc46)
{
float4 sc47 = gl_texture2DFetch(_uuInk, ivec2_ctor(clamp(sc46, float2(0.0, 0.0), float2(999.0, 799.0))), 0);
[branch] if ((sc47.w > 0.0299999993))
{
{ [loop] for(int sc48 = {0}; (sc48 < _uuDaubs); (sc48++))
{
[branch] if ((distance((sc47.xyz / sc47.w), _uuDaub[int_ctor(clamp(float_ctor_int(sc48), 0.0, 5.0))].xyz) < 0.0299999993))
{
return (int_ctor(_uuDaub[int_ctor(clamp(float_ctor_int(sc48), 0.0, 5.0))].w) + 1);
}
}
}
}
return 0;
}
float4 f_idAt(in float2 sc4a)
{
float4 sc4b = gl_texture2DFetch(_uuIds, ivec2_ctor(clamp(sc4a, float2(0.0, 0.0), float2(999.0, 799.0))), 0);
bool seb3 = (_uuDaubs > 0);
[branch] if (seb3)
{
(seb3 = (int_ctor(((sc4b.x * 255.0) + 0.5)) == 14));
}
[branch] if (seb3)
{
int sc4c = f_daubAt(sc4a);
[branch] if ((sc4c > 0))
{
float seb4 = {0};
[branch] if ((sc4c == 1))
{
(seb4 = 1.0);
}
else
{
(seb4 = 6.0);
}
return (vec4_ctor(seb4, 0.0, 0.0, 0.0) / 255.0);
}
}
return sc4b;
}
float3 f_colourAt(in float2 sc4e, in float sc4f)
{
bool seb5 = (_uuDaubs > 0);
[branch] if (seb5)
{
(seb5 = (int_ctor(((gl_texture2DFetch(_uuIds, ivec2_ctor(clamp(sc4e, float2(0.0, 0.0), float2(999.0, 799.0))), 0).x * 255.0) + 0.5)) == 14));
}
[branch] if (seb5)
{
int sc50 = f_daubAt(sc4e);
[branch] if ((sc50 > 0))
{
int seb6 = {0};
[branch] if ((sc50 == 1))
{
(seb6 = 0);
}
else
{
(seb6 = 3);
}
int sc51 = seb6;
float seb7 = {0};
[branch] if ((sc50 == 1))
{
(seb7 = (sc4e.y / max(_uuRim, 1.0)));
}
else
{
(seb7 = ((sc4e.y - _uuRim) / max((800.0 - _uuRim), 1.0)));
}
float sc52 = (2.0 * clamp(seb7, 0.0, 1.0));
float seb8 = {0};
[branch] if ((sc52 < 1.0))
{
(seb8 = sc52);
}
else
{
(seb8 = (sc52 - 1.0));
}
return f_toLab(lerp(_uuBehind[int_ctor(clamp(float_ctor_int((sc51 + int_ctor(min(sc52, 1.0)))), 0.0, 5.0))], _uuBehind[int_ctor(clamp(float_ctor_int(((sc51 + 1) + int_ctor(min(sc52, 1.0)))), 0.0, 5.0))], seb8));
}
}
return f_toLab(gl_texture2DLod(_uuAlbedo, (clamp(sc4e, float2(0.0, 0.0), float2(1000.0, 800.0)) / float2(1000.0, 800.0)), sc4f).xyz);
}
int f_matAt(in float2 sc54)
{
return int_ctor(((f_idAt(sc54).x * 255.0) + 0.5));
}
int f_partAt(in float2 sc56)
{
return int_ctor(((f_idAt(sc56).y * 255.0) + 0.5));
}
uint2 f_pcg_uint2(in uint2 sc58)
{
uint2 sc59 = ((sc58 * 747796405) + 2891336453);
uint2 sc5a = (((sc59 >> ((sc59 >> 28) + 4)) ^ sc59) * 277803737);
return ((sc5a >> 22) ^ sc5a);
}
uint4 f_pcg_uint4(in uint4 sc5c)
{
uint4 sc5d = ((sc5c * 747796405) + 2891336453);
uint4 sc5e = (((sc5d >> ((sc5d >> 28) + 4)) ^ sc5d) * 277803737);
return ((sc5e >> 22) ^ sc5e);
}
float f_grain_uint(in float2 sc60, in uint sc61)
{
uint2 sc62 = uvec2_ctor_int2(ivec2_ctor(floor(sc60)));
float2 sc63 = frac(sc60);
(sc63 = (((sc63 * sc63) * sc63) * ((sc63 * ((sc63 * 6.0) - 15.0)) + 10.0)));
float4 sc64 = (vec4_ctor_uint4((f_pcg_uint4((uvec4_ctor_uint_uint_uint_uint(sc62.x, (sc62.x + 1), sc62.x, (sc62.x + 1)) + f_pcg_uint2((uvec2_ctor_uint_uint(sc62.y, (sc62.y + 1)) + f_pcg_uint(sc61))).xxyy)) >> 8)) / 16777216.0);
float2 sc65 = lerp(sc64.xz, sc64.yw, sc63.x);
return lerp(sc65.x, sc65.y, sc63.y);
}
float f_strata_int(in float2 sc69, in int sc6a)
{
float sc6b = {0.5};
float sc6c = {0.0};
float sc6d = {0.0};
{ [loop] for(int sc6e = {0}; (sc6e < (sc6a + min(_uuPass, 0))); (sc6e++))
{
(sc6c += (sc6b * f_grain_uint(sc69, ((uint_ctor_int(sc6e) * 17) + 3))));
(sc6d += sc6b);
(sc6b *= 0.5);
(sc69 = mul(transpose(float2x2(1.60000002, 1.20000005, -1.20000005, 1.60000002)), sc69));
}
}
return (sc6c / sc6d);
}
float f_lucky_uint(in float2 sc78, in uint sc79)
{
float sc7a = {0.0};
{
int seb9 = {0};
[branch] if ((_uuTurn < 1.0))
{
(seb9 = 0);
}
else
{
(seb9 = 1);
}
int sc7b = seb9;
bool seac = (sc7b < 2);
{ for(; seac; )
{
{
float seba = {0};
[branch] if ((sc7b == 0))
{
(seba = _uuLuck.x);
}
else
{
(seba = _uuLuck.y);
}
float sc7c = f_grain_uint((sc78 + seba), sc79);
float sebb = {0};
bool sebc = (sc7b == 0);
[branch] if ((!sebc))
{
(sebc = (_uuTurn >= 1.0));
}
[branch] if (sebc)
{
(sebb = sc7c);
}
else
{
(sebb = lerp(sc7a, sc7c, _uuTurn));
}
(sc7a = sebb);
}
(sc7b++);
(seac = (sc7b < 2));
}
}
}
return sc7a;
}
float f_lit(in float3 sc84)
{
float sebd = {0};
[branch] if ((_uuMode == 1))
{
(sebd = 0.349999994);
}
else
{
(sebd = 1.0);
}
return ((dot(sc84, _uuKey) - _uuKey.z) * sebd);
}
float f_pick(in float2 sc86, in float sc87)
{
return (sc86.x + floor(((sc87 * sc86.y) * 0.999000013)));
}
float f_even(in float sc89)
{
return ((sc89 * 2.0) - 1.0);
}
float f_fall(in float sc8b, in float sc8c, in float sc8d)
{
return (1.0 - f_ramp_(sc8c, sc8b, sc8d));
}
float f_angle(in float2 sc8f)
{
float sebe = {0};
[branch] if ((dot(sc8f, sc8f) > 0.0))
{
(sebe = atan_emu(sc8f.y, sc8f.x));
}
else
{
(sebe = 0.0);
}
return sebe;
}
float3 f_moodAt(in float2 sc94)
{
float3 sc95 = ((vec3_ctor(f_grain_uint((sc94 * 0.0299999993), 71), f_grain_uint((sc94 * 0.0260000005), 72), f_grain_uint((sc94 * 0.0340000018), 73)) * 2.0) - 1.0);
return (clamp((sc95 * 1.5), -1.0, 1.0) * 0.620000005);
}
float f_key_(in float sc97)
{
float sebf = {0};
[branch] if ((sc97 < 0.680000007))
{
(sebf = 1.35000002);
}
else
{
(sebf = 1.12);
}
return max((0.600000024 + ((sc97 - 0.680000007) * sebf)), (0.200000003 + (0.119999997 * sc97)));
}
float3 f_dusk(in float3 sc99)
{
return lerp(sc99, vec3_ctor((sc99.x * 0.519999981), lerp((sc99.yz * 0.550000012), _uuTubes[17].yz, 0.349999994)), _uuNight);
}
float3 f_broken_float4(in float3 sc9f, in float3 sca0, in float4 sca1)
{
[branch] if ((_uuMode == 1))
{
(sca0.yz *= float2(0.5, 0.75));
}
float3 sca2 = (sc90 + (vec3_ctor(f_even(sca1.x), f_even(sca1.z), f_even(sca1.y)) * 0.5));
float sca3 = length(sc9f.yz);
float sca4 = (max((sca3 + (sca2.y * sca0.y)), 0.0) / max(sca3, 0.00100000005));
(sc9f = f_hueShift(sc9f, (sca2.z * sca0.z), min(sca4, 3.0)));
(sc9f.x += (sca2.x * sca0.x));
return sc9f;
}
float3 f_shine(in float3 sca6, in float sca7, in float sca8)
{
float sca9 = clamp(((-sca7) * 0.949999988), 0.0, 1.0);
float scaa = clamp((sca7 * 3.0), 0.0, 1.0);
return (sca6 + (sca8 * vec3_ctor(((0.0500000007 * scaa) - (0.150000006 * sca9)), 0.0, ((0.0219999999 * scaa) - (0.0520000011 * sca9)))));
}
float2 f_windAt(in float2 scac, in float scad)
{
float scae = clamp((scac.y / max(_uuHorizon, 220.0)), -0.600000024, 1.10000002);
float2 scaf = lerp(float2(0.00230000005, 0.00540000014), float2(0.00240000011, 0.00999999978), frac((scad * 0.617999971)));
return ((((vec2_ctor((scac.x + (_uuTime * 1.60000002)), scac.y) * scaf) * (1.0 + ((1.10000002 * scae) * abs(scae)))) + (0.5 * vec2_ctor(f_grain_uint((scac * 0.00700000022), 21), f_grain_uint((scac * 0.00700000022), 22)))) + vec2_ctor(scad, 1.70000005));
}
float f_heap(in float2 scb1, in float scb2, in float scb3, in float scb4)
{
return (((scb2 + (0.0900000036 * (f_grain_uint(((scb1 * float2(0.0160000008, 0.0340000018)) + scb4), 26) - 0.5))) + (0.200000003 * (min(scb3, 0.5) - 0.5))) + (0.0900000036 * _uuStorm));
}
float3 f_cloudsOf(in float2 scb6, in float3 scb7, in float scb8, in float scb9)
{
float scba = clamp((scb6.y / max(_uuHorizon, 220.0)), -0.600000024, 1.10000002);
float scbb = {0.0};
float scbc = {0.0};
float2 scbd = vec2_ctor((((scb6.x * 0.899999976) - (scb6.y * 0.419999987)) + (_uuTime * 1.20000005)), ((scb6.y * 0.899999976) + (scb6.x * 0.360000014)));
float4 scbe = frac(((scb9 * float4(0.617999971, 1.3247, 2.23609996, 0.754899979)) + float4(0.0, 0.349999994, 0.699999988, 0.150000006)));
float2 sec0 = {0, 0};
[branch] if ((_uuMode == 1))
{
(sec0 = (vec2_ctor((scbd.x * 0.00300000003), (scbd.y * 0.0115)) + scb9));
}
else
{
float2 sec1 = {0, 0};
[branch] if ((_uuMode == 2))
{
(sec1 = (vec2_ctor((((scb6.x * 0.00260000001) + (scb6.y * 0.00400000019)) + (_uuTime * 0.00200000009)), ((scb6.y * lerp(0.0120000001, 0.0219999999, scbe.w)) - (scb6.x * lerp(-0.00100000005, 0.0046000001, scbe.z)))) + scb9));
}
else
{
(sec1 = f_windAt(scb6, scb9));
}
(sec0 = sec1);
}
float2 scbf = sec0;
{
int sec2 = {0};
[branch] if ((_uuMode == 0))
{
(sec2 = 0);
}
else
{
(sec2 = 1);
}
int scc0 = sec2;
bool sead = (scc0 < 2);
{ for(; sead; )
{
{
float2 sec3 = {0, 0};
[branch] if ((scc0 == 0))
{
(sec3 = float2(0.0700000003, -0.109999999));
}
else
{
(sec3 = float2(0.0, 0.0));
}
float scc1 = f_strata_int((scbf + sec3), 4);
[branch] if ((scc0 == 0))
{
(scbc = scc1);
}
else
{
(scbb = scc1);
}
}
(scc0++);
(sead = (scc0 < 2));
}
}
}
[branch] if ((_uuMode == 1))
{
float scc2 = f_grain_uint((vec2_ctor((scb6.x * 0.00350000011), (scb6.y * 0.0130000003)) + 3.0), 23);
float scc3 = f_fall(0.460000008, 0.159999996, (scba + (0.340000004 * (scc2 - 0.5))));
float scc4 = f_grain_uint(((scb6 * float2(0.00380000006, 0.00719999988)) + 17.0), 27);
float3 scc5 = lerp(lerp(_uuTubes[1], _uuTubes[9], 0.400000006), (_uuTubes[11] + float3(0.129999995, 0.0, 0.0)), (0.5 * f_ramp_(0.419999987, 0.680000007, scc4)));
(scc5 += vec3_ctor((0.0160000008 * f_even(scc4)), 0.0, (-0.0140000004 * f_fall(0.550000012, 0.300000012, scc4))));
(scb7 = lerp(scc5, scb7, scc3));
(scb7 = lerp(scb7, (_uuTubes[2] + float3(0.0, 0.00999999978, 0.00800000038)), ((f_ramp_(0.419999987, 0.660000026, scbb) * (0.140000001 + (0.860000014 * scc3))) * 0.850000024)));
(scb7 = lerp(scb7, _uuTubes[3], ((0.550000012 * f_fall(0.540000021, 0.400000006, scbb)) * f_fall(1.0, 0.200000003, scba))));
return lerp(scb7, _uuTubes[19], (0.75 * f_ramp_(0.5, 0.949999988, (scba + (0.300000012 * (scc2 - 0.5))))));
}
[branch] if ((_uuMode == 2))
{
float sec4 = {0};
[branch] if ((_uuKey.x < 0.0))
{
(sec4 = -1.0);
}
else
{
(sec4 = 1.0);
}
float scc6 = clamp(((lerp(0.400000006, 0.660000026, scbe.z) + (((scb6.x - 500.0) * lerp(9.99999975e-05, 0.00120000006, scbe.x)) * sec4)) + (lerp(-0.699999988, 0.949999988, scbe.y) * (scba - 0.5))), 0.0, 1.0);
float3 scc7 = lerp(_uuTubes[0], _uuTubes[1], f_ramp_(0.25, 0.949999988, (scba + (0.400000006 * (scbb - 0.5)))));
float scc8 = f_ramp_(0.449999988, 0.800000012, scbe.w);
float scc9 = f_fall(0.219999999, 0.0199999996, scbe.w);
(scc7 = lerp(scc7, (_uuTubes[14] + float3(-0.0500000007, 0.0480000004, 0.0199999996)), (0.720000029 * scc8)));
(scc7 = lerp(scc7, (_uuTubes[1] + float3(-0.0299999993, 0.0350000001, 0.0250000004)), ((0.449999988 * scc9) * scba)));
(scb7 = lerp(scb7, scc7, (0.600000024 + (0.200000003 * scc8))));
float scca = (scc6 + (0.75 * (scbb - 0.5)));
(scb7 = lerp(scb7, (lerp(_uuTubes[14], _uuTubes[2], 0.25) + float3(-0.0500000007, 0.0, 0.0)), ((0.550000012 * f_fall(0.660000026, 0.479999989, scca)) * f_ramp_(0.100000001, 0.800000012, scba))));
(scb7 = lerp(scb7, (lerp(lerp(_uuTubes[3], (_uuTubes[17] + float3(0.129999995, 0.0, 0.0)), (0.300000012 * (1.0 - scba))), float3(0.680000007, -0.0260000005, -0.0219999999), (0.620000005 * f_fall(0.419999987, 0.239999995, (abs((scbe.z - 0.400000006)) + (0.200000003 * scba))))) + vec3_ctor((0.0199999996 * scba), (0.0120000001 * scba), 0.0)), (0.899999976 * f_fall(0.540000021, 0.239999995, scca))));
(scb7 = lerp(scb7, _uuTubes[2], ((0.649999976 * f_ramp_(0.560000002, 0.680000007, scbb)) * f_ramp_(0.150000006, 0.600000024, scc6))));
return lerp(scb7, _uuTubes[4], (((0.349999994 * f_ramp_(0.620000005, 1.0, scc6)) * f_ramp_(0.349999994, 0.600000024, scbb)) * scba));
}
float sccb = f_heap(scb6, scbb, scb8, scb9);
float sccc = (scbc - scbb);
float sccd = (f_ramp_(0.49000001, 0.600000024, sccb) * step(0.00999999978, scb8));
float3 scce = lerp(_uuTubes[2], (lerp(_uuTubes[3], _uuTubes[15], 0.219999999) + float3(-0.0350000001, 0.0, 0.0)), clamp(((0.0500000007 + ((sccc + 0.0149999997) * 12.0)) + (0.550000012 * f_ramp_(0.600000024, 0.75999999, sccb))), 0.0, 1.0));
(scce = lerp(scce, _uuTubes[14], ((((1.0 - _uuStorm) * 0.300000012) * f_ramp_(0.449999988, 0.620000005, f_grain_uint((scb6 * 0.0109999999), 25))) * f_ramp_(0.100000001, 0.899999976, scba))));
(scce = lerp(scce, (_uuTubes[17] + vec3_ctor((0.100000001 + (0.899999976 * sccc)), 0.0, 0.00600000005)), (0.720000029 * _uuStorm)));
return lerp(scb7, scce, (sccd * lerp(1.0, 0.720000029, f_ramp_(0.5, 1.0, scba))));
}
float3 f_clouds(in float2 scd0, in float3 scd1, in float scd2)
{
float3 scd3 = scd1;
{
int sec5 = {0};
[branch] if ((_uuTurn < 1.0))
{
(sec5 = 0);
}
else
{
(sec5 = 1);
}
int scd4 = sec5;
bool seae = (scd4 < 2);
{ for(; seae; )
{
{
float sec6 = {0};
[branch] if ((scd4 == 0))
{
(sec6 = _uuSky.x);
}
else
{
(sec6 = _uuSky.y);
}
float3 scd5 = f_cloudsOf(scd0, scd1, scd2, sec6);
float3 sec7 = {0, 0, 0};
bool sec8 = (scd4 == 0);
[branch] if ((!sec8))
{
(sec8 = (_uuTurn >= 1.0));
}
[branch] if (sec8)
{
(sec7 = scd5);
}
else
{
(sec7 = lerp(scd3, scd5, _uuTurn));
}
(scd3 = sec7);
}
(scd4++);
(seae = (scd4 < 2));
}
}
}
return scd3;
}
float3 f_glow(in float2 scd7, in float3 scd8)
{
{ [loop] for(int scd9 = {0}; (scd9 < _uuLightCount); (scd9++))
{
float4 scda = _uuLights[int_ctor(clamp(float_ctor_int(scd9), 0.0, 11.0))];
[branch] if ((scda.w > 1.5))
{
continue;
}
float scdb = distance(scd7, scda.xy);
float scdc = ((scda.z * 1.25) + 55.0);
float scdd = exp((((-scdb) * scdb) / ((2.0 * scdc) * scdc)));
bool sec9 = (_uuMode == 1);
[branch] if (sec9)
{
(sec9 = (scda.w < 0.5));
}
[branch] if (sec9)
{
(scdc = ((scda.z * 1.25) + 38.0));
(scdd = exp((((-scdb) * scdb) / ((2.0 * scdc) * scdc))));
(scd8 = lerp(scd8, lerp(_uuTubes[1], (_uuTubes[11] + float3(0.140000001, 0.0, 0.0)), 0.25), (0.850000024 * scdd)));
continue;
}
float3 seca = {0, 0, 0};
[branch] if ((scda.w < 0.5))
{
(seca = _uuTubes[5]);
}
else
{
(seca = _uuTubes[7]);
}
(scd8 = lerp(scd8, seca, (0.779999971 * scdd)));
(scd8.x += (0.0299999993 * scdd));
}
}
return scd8;
}
float3 f_skyAt(in float2 scdf, in float3 sce0)
{
return f_glow(scdf, f_clouds(scdf, sce0, _uuCloudy));
}
float3 f_beyond(in float2 sce2, in float3 sce3)
{
float sce4 = ((-sce2.y) - 40.0);
float sce5 = ((120.0 + (420.0 * f_power_(max(f_grain_uint(vec2_ctor(((sce2.x * 0.00520000001) + 1.29999995), 3.0), 41), 0.0), 1.5))) + (90.0 * f_grain_uint(vec2_ctor((sce2.x * 0.0209999997), 1.0), 42)));
(sce3.x -= (0.0450000018 * f_fall(420.0, 60.0, sce4)));
float3 sce6 = lerp(_uuTubes[13], _uuTubes[11], f_grain_uint((sce2 * float2(0.0299999993, 0.00600000005)), 44));
(sce6 = lerp(sce6, (_uuTubes[15] + float3(-0.119999997, 0.0, 0.0)), (0.349999994 * f_ramp_(0.5, 0.75, f_grain_uint((sce2 * float2(0.0120000001, 0.00700000022)), 45)))));
(sce6 = lerp(sce6, _uuTubes[12], ((0.620000005 * f_ramp_(0.579999983, 0.74000001, f_grain_uint(((sce2 * float2(0.0419999994, 0.00499999989)) + 2.0), 50))) * f_fall(700.0, 200.0, sce4))));
(sce6.yz *= 1.25);
return lerp(sce6, sce3, f_ramp_((sce5 - 150.0), (sce5 + 130.0), (sce4 + (60.0 * f_even(f_grain_uint((sce2 * float2(0.0500000007, 0.0120000001)), 46))))));
}
float3 f_seen(in float2 sce8, in float sce9, in bool scea)
{
bool secb = (sce8.y < 0.0);
[branch] if (secb)
{
(secb = (!scea));
}
bool sceb = secb;
bool secc = sceb;
[branch] if (secc)
{
(secc = (_uuPlace == 2));
}
bool scec = secc;
float3 secd = {0, 0, 0};
[branch] if (scea)
{
(secd = lerp(_uuTubes[0], _uuTubes[1], clamp((sce8.y / max(_uuHorizon, 1.0)), 0.0, 1.0)));
}
else
{
float3 sece = {0, 0, 0};
[branch] if (sceb)
{
(sece = _uuTubes[0]);
}
else
{
(sece = f_colourAt(sce8, sce9));
}
(secd = sece);
}
float3 sced = secd;
bool sed0 = (!scea);
[branch] if (sed0)
{
(sed0 = (!sceb));
}
bool secf = sed0;
[branch] if (secf)
{
(secf = (f_matAt(sce8) != 1));
}
[branch] if (secf)
{
return sced;
}
[branch] if (scec)
{
(sced = lerp(lerp(_uuTubes[8], _uuTubes[0], 0.449999988), _uuTubes[9], (0.0500000007 + ((0.400000006 * f_ramp_(80.0, 420.0, ((-sce8.y) - 40.0))) * f_grain_uint((sce8 * 0.00400000019), 43)))));
}
float2 sed1 = {0, 0};
[branch] if (scec)
{
(sed1 = vec2_ctor((sce8.x * 0.899999976), ((sce8.y * 0.550000012) + 260.0)));
}
else
{
(sed1 = sce8);
}
float sed2 = {0};
[branch] if (scec)
{
(sed2 = 0.419999987);
}
else
{
(sed2 = _uuCloudy);
}
(sced = f_clouds(sed1, sced, sed2));
float3 sed3 = {0, 0, 0};
[branch] if (scec)
{
(sed3 = f_beyond(sce8, sced));
}
else
{
(sed3 = f_glow(sce8, sced));
}
return sed3;
}
float f_barThick(in float scf0)
{
return (5.0 + (8.0 * clamp(((scf0 - 300.0) / 500.0), 0.0, 1.0)));
}
float f_barOf(in float scf2)
{
float sed4 = {0};
[branch] if ((scf2 < 300.0))
{
(sed4 = ((scf2 - 300.0) / 5.0));
}
else
{
(sed4 = (62.5 * log((1.0 + (0.00319999992 * max((scf2 - 300.0), 0.0))))));
}
return sed4;
}
float f_barAt(in float scf4)
{
float sed5 = {0};
[branch] if ((scf4 < 0.0))
{
(sed5 = (300.0 + (5.0 * scf4)));
}
else
{
(sed5 = (300.0 + ((exp((scf4 / 62.5)) - 1.0) / 0.00319999992)));
}
return sed5;
}
float2 f_bankAt(in float2 scf6)
{
return gl_texture2DFetch(_uuMirror, ivec2_ctor((clamp((scf6 / float2(1000.0, 800.0)), 0.0, 0.999000013) * vec2_ctor_int2(gl_texture2DSize(_uuMirror, 0)))), 0).xy;
}
float f_shore(in float2 scf8)
{
{ [loop] for(int scf9 = {0}; (scf9 < (4 + min(_uuPass, 0))); (scf9++))
{
float sed6 = {0};
[branch] if ((scf9 == 0))
{
(sed6 = 0.0);
}
else
{
float sed7 = {0};
[branch] if ((scf9 == 1))
{
(sed7 = 5.0);
}
else
{
float sed8 = {0};
[branch] if ((scf9 == 2))
{
(sed8 = -5.0);
}
else
{
(sed8 = -11.0);
}
(sed7 = sed8);
}
(sed6 = sed7);
}
float2 scfa = f_bankAt((scf8 + vec2_ctor(0.0, sed6)));
[branch] if ((scfa.y > 0.5))
{
return min(scfa.x, scf8.y);
}
}
}
return (scf8.y - 1.0);
}
float2 f_mirrored(in float2 scfc, in float scfd)
{
float scfe = (scfc.y - scfd);
float scff = floor(f_barOf(scfc.y));
float sd00 = (_uuTime * 0.349999994);
float sd01 = (((f_hash2_int2_uint(ivec2_ctor_int_int(int_ctor(scff), 5), 77) - 0.5) + (0.180000007 * sin((sd00 + (scff * 1.89999998))))) * min(17.0, (3.0 + (0.0549999997 * scfe))));
return vec2_ctor((scfc.x + sd01), (scfd - (scfe / 0.720000029)));
}
bool f_solid(in float2 sd03)
{
[branch] if ((sd03.y < 1.0))
{
return false;
}
int sd04 = f_matAt(sd03);
bool sed9 = (sd04 > 4);
[branch] if ((!sed9))
{
(sed9 = (sd04 == 0));
}
return sed9;
}
bool f_hangs(in float2 sd08, in float sd09)
{
{ [loop] for(int sd0a = {0}; (sd0a < _uuHangs); (sd0a++))
{
float4 sd0b = _uuHang[int_ctor(clamp(float_ctor_int(sd0a), 0.0, 15.0))];
bool sedc = (sd08.x > sd0b.x);
[branch] if (sedc)
{
(sedc = (sd08.x < sd0b.y));
}
bool sedb = sedc;
[branch] if (sedb)
{
(sedb = (sd08.y > sd0b.z));
}
bool seda = sedb;
[branch] if (seda)
{
bool sedd = {0};
[branch] if ((sd0b.w < 0.0))
{
(sedd = (sd08.y < (-sd0b.w)));
}
else
{
(sedd = (sd09 < sd0b.w));
}
(seda = sedd);
}
[branch] if (seda)
{
return true;
}
}
}
return false;
}
float f_along_int(in float2 sd0d, in float sd0e, in float sd0f, in int sd10)
{
float sd11 = {0.0};
{ [loop] for(int sd12 = {1}; (sd12 <= (5 + min(_uuPass, 0))); (sd12++))
{
float sd13 = ((sd0f * float_ctor_int(sd12)) / 5.0);
[branch] if ((f_partAt((sd0d + vec2_ctor((sd0e * sd13), 0.0))) != sd10))
{
break;
}
(sd11 = sd13);
}
}
return sd11;
}
float4 f_headAt(in float2 sd18)
{
float4 sd19 = _uuFace[0];
{ [loop] for(int sd1a = {1}; (sd1a < _uuFaces); (sd1a++))
{
[branch] if ((distance(sd18, _uuFace[int_ctor(clamp(float_ctor_int((sd1a * 3)), 0.0, 11.0))].xy) < distance(sd18, sd19.xy)))
{
(sd19 = _uuFace[int_ctor(clamp(float_ctor_int((sd1a * 3)), 0.0, 11.0))]);
}
}
}
return sd19;
}
float f_brushFor_float4(in float4 sd1c)
{
return clamp((sd1c.z / 150.0), 0.649999976, 1.75);
}
void f_stayIn__sTouch_0_int(inout _sTouch_0 sd1e, in int sd1f, in float sd20)
{
float2 sd21 = vec2_ctor(cos(sd1e._uang), sin(sd1e._uang));
float sd22 = (sd1e._ulen * 0.5);
float sd23 = sd22;
float sd24 = sd22;
{ [loop] for(int sd25 = {1}; (sd25 <= (4 + min(_uuPass, 0))); (sd25++))
{
float sd26 = ((sd22 * float_ctor_int(sd25)) / 4.0);
[branch] if ((f_partAt((sd1e._up + (sd21 * sd26))) != sd1f))
{
(sd23 = ((sd22 * (float_ctor_int(sd25) - 0.600000024)) / 4.0));
break;
}
}
}
{ [loop] for(int sd27 = {1}; (sd27 <= (4 + min(_uuPass, 0))); (sd27++))
{
float sd28 = ((sd22 * float_ctor_int(sd27)) / 4.0);
[branch] if ((f_partAt((sd1e._up - (sd21 * sd28))) != sd1f))
{
(sd24 = ((sd22 * (float_ctor_int(sd27) - 0.600000024)) / 4.0));
break;
}
}
}
(sd23 = min((sd23 + sd20), sd22));
(sd24 = min((sd24 + sd20), sd22));
(sd1e._up += ((sd21 * (sd23 - sd24)) * 0.5));
(sd1e._ulen = max((sd23 + sd24), (sd1e._uwid * 0.899999976)));
}
void f_alongRim__sTouch_0__sField_0(inout _sTouch_0 sd2a, in _sField_0 sd2b, in float sd2c, in float sd2d)
{
float2 sd2e = {0.0, 0.0};
{ [loop] for(int sd2f = {0}; (sd2f < (8 + min(_uuPass, 0))); (sd2f++))
{
float sd30 = (float_ctor_int(sd2f) * 0.785399973);
float2 sd31 = vec2_ctor(cos(sd30), sin(sd30));
[branch] if ((f_partAt((sd2b._up + (sd31 * sd2c))) != sd2b._upart))
{
(sd2e += sd31);
}
}
}
float sd32 = length(sd2e);
bool sede = (sd32 < 0.600000024);
[branch] if ((!sede))
{
(sede = (f_grain_uint(((sd2b._up * 0.0209999997) + 5.0), 59) > 0.699999988));
}
[branch] if (sede)
{
return;
}
float sd33 = atan_emu(sd2e.x, (-sd2e.y));
(sd2a._uang = (sd33 + (f_even(sd2d) * 0.159999996)));
(sd2a._ubend *= 0.5);
(sd2a._uwid *= 0.850000024);
(sd2a._ulen *= 0.899999976);
[branch] if ((sd2c > 8.5))
{
(sd2a._up -= (((sd2e / sd32) * sd2a._uwid) * 0.300000012));
}
}
void f_water__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 sd35, in _sField_0 sd36, in float4 sd37, in float4 sd38, in float4 sd39)
{
bool sd3a = (_uuPlace == 1);
bool sd3b = (_uuPlace == 2);
float sd3c = f_shore(sd36._up);
float sd3d = (sd36._up.y - sd3c);
float sedf = {0};
[branch] if (sd3b)
{
(sedf = -260.0);
}
else
{
(sedf = _uuHorizon);
}
float sd3e = sedf;
float sd3f = clamp(((sd36._up.y - sd3e) / max((800.0 - sd3e), 1.0)), 0.0, 1.0);
float sd40 = lerp(0.449999988, 1.14999998, sd3f);
float sd41 = floor(f_barOf(sd36._up.y));
float sd42 = f_barThick(sd36._up.y);
float2 sd43 = f_mirrored(sd36._up, sd3c);
bool see1 = (!sd3b);
[branch] if (see1)
{
(see1 = f_solid(sd43));
}
bool see0 = see1;
[branch] if (see0)
{
(see0 = f_hangs(sd43, sd3c));
}
bool sd44 = see0;
bool see2 = sd3b;
[branch] if (see2)
{
(see2 = (!f_solid(sd43)));
}
[branch] if (see2)
{
(sd3c = -60.0);
(sd3d = (sd36._up.y - sd3c));
(sd43 = f_mirrored(sd36._up, sd3c));
}
bool see3 = f_solid(sd43);
[branch] if (see3)
{
(see3 = (!sd44));
}
bool sd45 = see3;
float sd46 = {1.0};
[branch] if ((sd3a || sd3b))
{
[branch] if (sd45)
{
(sd46 = 0.0);
{ [loop] for(int sd47 = {0}; (sd47 < (3 + min(_uuPass, 0))); (sd47++))
{
float see4 = {0};
[branch] if ((sd47 == 0))
{
(see4 = 13.0);
}
else
{
float see5 = {0};
[branch] if ((sd47 == 1))
{
(see5 = 28.0);
}
else
{
(see5 = 50.0);
}
(see4 = see5);
}
[branch] if (f_solid((sd43 - vec2_ctor(0.0, see4))))
{
float see6 = {0};
[branch] if ((sd47 == 0))
{
(see6 = 0.400000006);
}
else
{
float see7 = {0};
[branch] if ((sd47 == 1))
{
(see7 = 0.349999994);
}
else
{
(see7 = 0.25);
}
(see6 = see7);
}
(sd46 += see6);
}
}
}
}
else
{
bool seea = (_uuPass == 1);
[branch] if (seea)
{
(seea = (!sd44));
}
bool see9 = seea;
[branch] if (see9)
{
(see9 = (sd3d > 14.0));
}
bool see8 = see9;
[branch] if (see8)
{
(see8 = (sd39.w < 0.200000003));
}
[branch] if (see8)
{
float2 sd48 = (sd43 + vec2_ctor(0.0, (6.0 + (24.0 * sd38.w))));
bool seeb = (sd48.y < (sd3c - 4.0));
[branch] if (seeb)
{
(seeb = f_solid(sd48));
}
[branch] if (seeb)
{
(sd43 = sd48);
(sd45 = true);
(sd46 = 0.0);
}
}
}
}
bool sd49 = ((sd3a || sd3b) && sd45);
float seec = {0};
[branch] if (sd3a)
{
(seec = 0.419999987);
}
else
{
(seec = 0.239999995);
}
bool sd4a = (sd38.w < seec);
bool seed = {0};
[branch] if ((_uuPass == 0))
{
bool seef = sd49;
[branch] if (seef)
{
(seef = (_uuMode == 1));
}
bool seee = seef;
[branch] if (seee)
{
(seee = (sd3d > 7.0));
}
(seed = seee);
}
else
{
bool sef0 = {0};
[branch] if ((_uuPass == 1))
{
(sef0 = sd49);
}
else
{
bool sef2 = (_uuPass == 2);
[branch] if (sef2)
{
(sef2 = (_uuMode != 1));
}
bool sef1 = sef2;
[branch] if (sef1)
{
(sef1 = (!sd4a));
}
(sef0 = sef1);
}
(seed = sef0);
}
bool sd4b = seed;
float3 sd4c = {0.0, 0.0, 0.0};
float3 sd4d = sd4c;
{
int sd4e = {0};
int sef3 = {0};
[branch] if (sd4b)
{
(sef3 = 2);
}
else
{
(sef3 = 1);
}
bool seaf = (sd4e < sef3);
{ for(; seaf; )
{
{
float2 sef4 = {0, 0};
[branch] if ((sd4e == 0))
{
(sef4 = sd43);
}
else
{
float sef5 = {0};
[branch] if ((_uuPass == 2))
{
(sef5 = (min(sd43.y, 0.0) - (160.0 * sd38.w)));
}
else
{
(sef5 = -30.0);
}
(sef4 = vec2_ctor(sd43.x, sef5));
}
float sef6 = {0};
[branch] if ((sd4e > 0))
{
(sef6 = 3.0);
}
else
{
float sef7 = {0};
[branch] if (((_uuPass == 1) && sd49))
{
(sef7 = 1.0);
}
else
{
(sef7 = 2.0);
}
(sef6 = sef7);
}
float3 sd4f = f_seen(sef4, sef6, ((sd4e == 0) && sd44));
[branch] if ((sd4e == 0))
{
(sd4c = sd4f);
}
else
{
(sd4d = sd4f);
}
}
(sd4e++);
int sef8 = {0};
[branch] if (sd4b)
{
(sef8 = 2);
}
else
{
(sef8 = 1);
}
(seaf = (sd4e < sef8));
}
}
}
float3 sd50 = lerp(_uuTubes[9], lerp(_uuTubes[8], _uuTubes[10], f_ramp_(0.400000006, 1.0, sd3f)), f_ramp_(-0.100000001, 0.449999988, sd3f));
float sd51 = f_lucky_uint((sd36._up * float2(0.00650000013, 0.0120000001)), 62);
float sd52 = f_lucky_uint(((sd36._up * float2(0.00499999989, 0.00999999978)) + 7.0), 63);
[branch] if ((!sd3b))
{
(sd50 = lerp(sd50, (_uuTubes[17] + float3(0.119999997, 0.0120000001, 0.0)), (0.419999987 * f_ramp_(0.519999981, 0.800000012, sd51))));
float sef9 = {0};
[branch] if (sd3a)
{
(sef9 = 0.400000006);
}
else
{
(sef9 = 1.0);
}
(sd50 = lerp(sd50, lerp(_uuTubes[11], _uuTubes[10], 0.5), ((0.449999988 * f_fall(0.5, 0.219999999, sd52)) * sef9)));
}
[branch] if ((_uuMode == 1))
{
(sd50 = lerp(lerp(_uuTubes[8], _uuTubes[9], (0.349999994 + (0.649999976 * sd51))), _uuTubes[10], (0.300000012 * f_ramp_(0.300000012, 1.0, sd3f))));
(sd50 = lerp(sd50, lerp(_uuTubes[10], _uuTubes[19], 0.5), (0.850000024 * f_fall(0.419999987, 0.0199999996, sd3f))));
}
(sd50.yz *= 1.17999995);
bool sefa = (_uuMode == 0);
[branch] if (sefa)
{
(sefa = (!sd3b));
}
[branch] if (sefa)
{
float sefb = {0};
[branch] if (sd3a)
{
(sefb = 0.100000001);
}
else
{
(sefb = 0.0700000003);
}
(sd50.x -= ((1.0 - _uuNight) * (0.0450000018 + (sefb * f_ramp_(0.0500000007, 0.699999988, sd3f)))));
}
[branch] if (sd3b)
{
float sd53 = f_grain_uint((vec2_ctor(((sd36._up.x * 0.00620000018) + (0.150000006 * sd51)), (sd36._up.y * 0.00300000003)) + 11.0), 66);
float sd54 = f_ramp_(0.419999987, 0.720000029, sd53);
float sd55 = f_fall(0.5, 0.219999999, (sd53 + (0.25 * (sd52 - 0.5))));
(sd50 = f_hueShift(sd50, ((0.230000004 + (0.200000003 * sd54)) - (0.660000026 * sd55)), (1.01999998 - (0.159999996 * sd55))));
(sd50.x -= ((0.0399999991 + (0.0240000002 * sd55)) - (0.0120000001 * sd54)));
(sd50 = lerp(sd50, (_uuTubes[15] + float3(-0.140000001, 0.0, 0.0)), (0.340000004 * f_ramp_(0.600000024, 0.819999993, sd51))));
float2 sd56 = ((sd36._up - float2(430.0, 330.0)) / float2(620.0, 520.0));
float sd57 = dot(sd56, sd56);
(sd50.x += ((0.0549999997 * exp(((-sd57) * 3.0))) - (0.0500000007 * f_ramp_(0.400000006, 1.29999995, sd57))));
}
float sefc = {0};
[branch] if (sd45)
{
(sefc = 1.0);
}
else
{
float sefd = {0};
[branch] if (sd3b)
{
(sefd = f_fall(0.0500000007, -0.0500000007, (distance(sd4c, _uuTubes[13]) - distance(sd4c, _uuTubes[0]))));
}
else
{
(sefd = 0.0);
}
(sefc = sefd);
}
float sd58 = sefc;
bool sf00 = (!sd3a);
[branch] if (sf00)
{
(sf00 = (!sd49));
}
bool seff = sf00;
[branch] if (seff)
{
(seff = (sd58 > 0.5));
}
bool sefe = seff;
[branch] if (sefe)
{
(sefe = (sd3d > 5.0));
}
bool sd59 = sefe;
float sf01 = {0};
[branch] if (sd45)
{
(sf01 = 0.119999997);
}
else
{
float sf02 = {0};
[branch] if (sd3b)
{
(sf02 = lerp(0.620000005, 0.460000008, sd58));
}
else
{
(sf02 = 0.419999987);
}
(sf01 = sf02);
}
float3 sd5a = lerp(sd4c, sd50, (sf01 + (0.180000007 * sd3f)));
[branch] if ((_uuMode == 1))
{
(sd5a = lerp(sd5a, lerp(_uuTubes[19], _uuTubes[10], 0.219999999), (0.800000012 * exp(((-sd3d) / 55.0)))));
}
(sd35._uheight = 0.449999988);
float sd5b = f_grain_uint(vec2_ctor(((sd36._up.x * 0.00549999997) + (sd41 * 3.70000005)), (sd41 * 5.30000019)), 64);
float sd5c = f_ramp_(0.600000024, 0.720000029, (sd5b + (0.100000001 * f_ramp_(20.0, 320.0, sd3d))));
[branch] if ((_uuPass == 0))
{
bool sf03 = sd49;
[branch] if (sf03)
{
(sf03 = (sd3d > 7.0));
}
[branch] if (sf03)
{
float3 sf04 = {0, 0, 0};
[branch] if ((_uuMode == 1))
{
(sf04 = lerp(sd4d, sd50, 0.600000024));
}
else
{
(sf04 = lerp(sd5a, sd50, (0.400000006 + (0.349999994 * f_ramp_(10.0, 190.0, sd3d)))));
}
(sd5a = sf04);
}
(sd5a = f_broken_float4((sd5a + float3(-0.0350000001, 0.0, 0.0)), float3(0.0350000001, 0.0140000004, 0.159999996), sd38));
(sd35._ulab = sd5a);
(sd35._ulab2 = (sd5a + float3(0.0299999993, 0.0, 0.0)));
(sd35._ualpha = 0.949999988);
[branch] if (sd59)
{
(sd35._uang = (1.57079995 + (f_even(sd39.x) * 0.140000001)));
(sd35._ulen = (34.0 + (40.0 * sd40)));
(sd35._uwid = (17.0 + (9.0 * sd40)));
}
else
{
(sd35._uang = (f_even(sd39.x) * 0.159999996));
(sd35._ulen = (50.0 + (45.0 * sd40)));
(sd35._uwid = (15.0 + (10.0 * sd40)));
}
(sd35._ubend = (f_even(sd39.y) * 0.159999996));
(sd35._ubrush = f_pick(float2(12.0, 3.0), sd38.w));
(sd35._udry = 0.349999994);
(sd35._uheight = 0.25);
return;
}
[branch] if ((_uuPass == 1))
{
[branch] if (sd49)
{
bool sd5d = (_uuMode == 1);
float3 sd5e = sd4c;
float sf05 = {0};
[branch] if (sd5d)
{
(sf05 = 0.0);
}
else
{
(sf05 = f_ramp_(0.660000026, 0.800000012, sd5e.x));
}
float sd5f = sf05;
float sf06 = {0};
[branch] if (sd5d)
{
(sf06 = lerp(0.970000029, 0.25999999, f_ramp_(5.0, 130.0, sd3d)));
}
else
{
(sf06 = lerp(lerp(0.959999979, 0.180000007, f_ramp_(6.0, 230.0, sd3d)), lerp(0.949999988, 0.579999983, f_ramp_(30.0, 320.0, sd3d)), sd5f));
}
float sd60 = sf06;
float sf07 = {0};
[branch] if (sd5d)
{
(sf07 = 78.0);
}
else
{
(sf07 = (104.0 * lerp(0.449999988, 1.0, sd46)));
}
float sd61 = sf07;
float sf08 = {0};
[branch] if (sd5d)
{
(sf08 = 0.600000024);
}
else
{
(sf08 = 0.660000026);
}
float sf09 = {0};
[branch] if (sd5d)
{
(sf09 = 1.54999995);
}
else
{
(sf09 = 1.39999998);
}
float sd62 = lerp(sf08, sf09, f_hash2_int2_uint(ivec2_ctor_int_int(int_ctor(sd41), 9), 93));
float sf0a = {0};
[branch] if ((sd46 > 0.0))
{
float sf0b = {0};
[branch] if (sd5d)
{
(sf0b = 0.75);
}
else
{
(sf0b = 0.5);
}
(sf0a = (sd60 * lerp(sf0b, 1.0, sd46)));
}
else
{
(sf0a = 0.800000012);
}
bool sd63 = (f_hash2_int2_uint(ivec2_ctor_int_int(int_ctor(sd41), int_ctor(floor(((sd36._up.x / sd61) + f_hash2_int2_uint(ivec2_ctor_int_int(int_ctor(sd41), 3), 92))))), 90) < sf0a);
[branch] if (sd63)
{
(sd5a = sd5e);
float sf0c = {0};
[branch] if (sd5d)
{
(sf0c = 0.0);
}
else
{
(sf0c = ((0.0900000036 * f_ramp_(0.620000005, 0.899999976, sd5a.x)) * (1.0 - (0.75 * sd5f))));
}
(sd5a.x -= (0.0350000001 + sf0c));
float sf0d = {0};
[branch] if ((_uuMode == 1))
{
(sf0d = 0.879999995);
}
else
{
float sf0e = {0};
[branch] if (sd3b)
{
(sf0e = 1.14999998);
}
else
{
(sf0e = 1.0);
}
(sf0d = sf0e);
}
(sd5a.yz *= sf0d);
float sf0f = {0};
[branch] if ((sd3b || sd5d))
{
(sf0f = 0.219999999);
}
else
{
(sf0f = 0.25999999);
}
float sf10 = {0};
[branch] if ((sd5d || sd3b))
{
(sf10 = 260.0);
}
else
{
(sf10 = 190.0);
}
float sf11 = {0};
[branch] if (sd5d)
{
(sf11 = 0.0);
}
else
{
(sf11 = (0.119999997 * (1.0 - sd46)));
}
(sd5a = lerp(sd5a, sd50, (((sf0f + (0.300000012 * f_ramp_(0.0, sf10, sd3d))) + sf11) * (1.0 - (0.620000005 * sd5f)))));
bool sf12 = (!sd5d);
[branch] if (sf12)
{
(sf12 = (sd38.x < 0.239999995));
}
[branch] if (sf12)
{
(sd5a = lerp(sd5a, _uuTubes[17], (0.419999987 - (0.219999999 * sd5f))));
}
float3 sf13 = {0, 0, 0};
[branch] if (sd5d)
{
(sf13 = float3(0.0350000001, 0.0120000001, 0.100000001));
}
else
{
(sf13 = float3(0.0549999997, 0.0179999992, 0.200000003));
}
(sd5a = f_broken_float4(sd5a, sf13, sd38));
(sd35._up.y = (f_barAt((sd41 + 0.5)) + ((f_even(sd37.x) * 0.159999996) * sd42)));
(sd35._uwid = ((sd42 * sd62) * lerp(0.75, 1.14999998, sd37.w)));
(sd35._ulen = (lerp(26.0, 62.0, sd37.z) * (0.5 + (0.5 * sd40))));
int sd64 = f_partAt(sd43);
float sd65 = f_along_int(sd43, 1.0, (sd35._ulen * 0.5), sd64);
float sd66 = f_along_int(sd43, -1.0, (sd35._ulen * 0.5), sd64);
(sd35._up.x += ((sd65 - sd66) * 0.5));
float sd67 = (sd65 + sd66);
bool sf14 = (sd67 < 14.0);
[branch] if (sf14)
{
(sf14 = (sd39.x > (sd67 / 14.0)));
}
[branch] if (sf14)
{
(sd35._ualpha = 0.0);
return;
}
(sd35._ulen = max(sd67, (13.0 * sd40)));
[branch] if ((!sd5d))
{
(sd35._ulen *= lerp(0.74000001, 1.10000002, sd38.z));
(sd35._up.x += ((f_even(sd39.z) * 7.0) * sd40));
}
[branch] if ((sd67 < 20.0))
{
(sd35._uwid *= 0.800000012);
(sd35._up.y += ((f_even(sd37.y) * 0.300000012) * sd42));
}
float sf15 = {0};
[branch] if ((sd67 < 20.0))
{
(sf15 = 0.159999996);
}
else
{
(sf15 = 0.0500000007);
}
(sd35._uang = ((f_even(sd39.y) * sf15) + (0.0700000003 * f_even(sd39.z))));
float sf16 = {0};
[branch] if (sd5d)
{
(sf16 = 0.0);
}
else
{
(sf16 = (0.300000012 * f_even(sd37.y)));
}
(sd35._ubend = sf16);
float2 sf17 = {0, 0};
bool sf18 = (sd67 < 20.0);
[branch] if ((!sf18))
{
(sf18 = (sd38.y < 0.75));
}
[branch] if (sf18)
{
(sf17 = float2(0.0, 4.0));
}
else
{
float2 sf19 = {0, 0};
[branch] if (sd5d)
{
(sf19 = float2(10.0, 2.0));
}
else
{
(sf19 = float2(7.0, 3.0));
}
(sf17 = sf19);
}
(sd35._ubrush = f_pick(sf17, sd38.w));
(sd35._udry = 0.449999988);
(sd35._ulab = sd5a);
(sd35._ulab2 = (sd5a + float3(0.0299999993, 0.0, 0.00999999978)));
(sd35._uheight = 0.800000012);
return;
}
(sd5a = lerp(sd4d, sd50, 0.5));
}
[branch] if (sd59)
{
(sd5a.x -= 0.0199999996);
(sd5a.yz *= 1.13999999);
(sc90 = f_moodAt((sd36._up * float2(1.60000002, 0.349999994))));
(sd5a = f_broken_float4(sd5a, float3(0.075000003, 0.0179999992, 0.239999995), sd38));
(sd35._uang = (1.57079995 + (f_even(sd39.y) * 0.119999997)));
(sd35._ubend = (f_even(sd39.z) * 0.119999997));
(sd35._ulen = (lerp(18.0, 52.0, sd37.z) * sd40));
(sd35._uwid = (lerp(4.5, 10.0, sd37.w) * sd40));
float2 sf1a = {0, 0};
[branch] if ((sd38.w < 0.449999988))
{
(sf1a = float2(0.0, 4.0));
}
else
{
float2 sf1b = {0, 0};
[branch] if ((sd38.w < 0.800000012))
{
(sf1b = float2(4.0, 3.0));
}
else
{
(sf1b = float2(12.0, 3.0));
}
(sf1a = sf1b);
}
(sd35._ubrush = f_pick(sf1a, sd39.w));
(sd35._udry = 0.620000005);
(sd35._ulab2 = (sd5a + vec3_ctor((0.0500000007 * f_even(sd39.w)), 0.0, 0.0120000001)));
}
else
{
[branch] if ((sd39.x > 0.720000029))
{
(sd35._ualpha = 0.0);
return;
}
(sd5a = f_broken_float4(sd5a, float3(0.0399999991, 0.0120000001, 0.140000001), sd38));
(sd35._uang = ((f_even(sd39.y) * 0.129999995) + (0.119999997 * f_even(sd51))));
(sd35._ubend = (f_even(sd39.z) * 0.180000007));
(sd35._ulen = (lerp(24.0, 62.0, sd37.z) * sd40));
(sd35._uwid = (lerp(6.0, 12.5, sd37.w) * sd40));
float2 sf1c = {0, 0};
[branch] if ((sd38.w < 0.600000024))
{
(sf1c = float2(12.0, 3.0));
}
else
{
(sf1c = float2(0.0, 4.0));
}
(sd35._ubrush = f_pick(sf1c, sd39.w));
(sd35._udry = 0.579999983);
(sd35._ualpha = 0.850000024);
(sd35._ulab2 = (sd5a + vec3_ctor((0.0299999993 * f_even(sd39.w)), 0.0, 0.00600000005)));
}
(sd35._ulab = sd5a);
return;
}
float sd68 = frac(((_uuTime / (9.0 + (5.0 * sd39.w))) + (sd38.y * 7.0)));
(sd35._up.x += ((sd68 - 0.5) * (3.0 + (5.0 * sd40))));
(sd35._ualpha = (f_ramp_(0.0, 0.200000003, sd68) * f_fall(1.0, 0.800000012, sd68)));
(sd35._ulen = (lerp(12.0, 40.0, (sd37.z * sd37.z)) * sd40));
(sd35._uwid = (lerp(2.5999999, 6.80000019, sd37.w) * sd40));
(sd35._uang = (f_even(sd39.y) * 0.100000001));
(sd35._ubend = (f_even(sd39.z) * 0.200000003));
bool sf1d = (_uuMode == 1);
[branch] if (sf1d)
{
(sf1d = (_uuPass == 2));
}
[branch] if (sf1d)
{
float sd69 = f_hash2_int2_uint(ivec2_ctor_int_int(int_ctor((sd36._up.x / 30.0)), int_ctor(sd41)), 91);
float sd6a = f_ramp_(0.449999988, 0.620000005, f_grain_uint(vec2_ctor(((sd36._up.x * 0.00400000019) + (sd41 * 2.29999995)), (sd41 * 4.0999999)), 65));
[branch] if ((sd39.x > ((0.0149999997 + (0.104999997 * sd6a)) * f_ramp_(20.0, 210.0, sd3d))))
{
(sd35._ualpha = 0.0);
return;
}
float3 sf1e = {0, 0, 0};
[branch] if ((sd69 < 0.680000007))
{
(sf1e = (lerp(_uuTubes[10], sd50, 0.100000001) + vec3_ctor((-0.0450000018 + (0.0399999991 * f_even(sd38.x))), 0.0, 0.0)));
}
else
{
(sf1e = (lerp(sd5a, _uuTubes[1], 0.5) + float3(0.0500000007, 0.0, 0.0)));
}
(sd5a = sf1e);
(sd35._ulen = (lerp(20.0, 46.0, sd37.z) * sd40));
(sd35._uwid = (lerp(4.4000001, 7.5999999, sd37.w) * sd40));
(sd35._uang = (f_even(sd39.y) * 0.129999995));
(sd35._ubrush = f_pick(float2(7.0, 3.0), sd39.w));
(sd35._udry = 0.550000012);
(sd35._uheight = 0.899999976);
(sd35._ulab = sd5a);
(sd35._ulab2 = (sd5a + float3(0.0299999993, 0.0, 0.0)));
return;
}
[branch] if ((_uuPass == 2))
{
float sf1f = {0};
[branch] if (sd3a)
{
(sf1f = 0.5);
}
else
{
float sf20 = {0};
[branch] if (sd3b)
{
(sf20 = 0.0500000007);
}
else
{
(sf20 = 0.100000001);
}
float sf21 = {0};
[branch] if (sd3b)
{
(sf21 = 0.419999987);
}
else
{
(sf21 = 0.850000024);
}
(sf1f = lerp(sf20, sf21, sd5c));
}
[branch] if ((sd39.x > sf1f))
{
(sd35._ualpha = 0.0);
return;
}
float3 sd6b = lerp(sd4d, _uuTubes[9], 0.349999994);
[branch] if ((sd3a || sd3b))
{
(sd35._ulen *= 1.35000002);
}
float3 sf22 = {0, 0, 0};
[branch] if (sd4a)
{
(sf22 = (lerp(sd5a, _uuTubes[10], 0.5) + float3(-0.0199999996, 0.0, 0.0)));
}
else
{
float sf23 = {0};
[branch] if (sd3b)
{
(sf23 = (0.159999996 + (0.159999996 * sd5c)));
}
else
{
(sf23 = (0.400000006 + (0.300000012 * sd5c)));
}
(sf22 = (lerp(sd5a, sd6b, sf23) + float3(0.0120000001, 0.0, 0.0)));
}
(sd5a = sf22);
(sd5a = f_broken_float4(sd5a, float3(0.0450000018, 0.0140000004, 0.200000003), sd38));
float2 sf24 = {0, 0};
[branch] if ((sd38.x < 0.5))
{
(sf24 = float2(0.0, 4.0));
}
else
{
float2 sf25 = {0, 0};
[branch] if ((sd38.x < 0.699999988))
{
(sf25 = float2(7.0, 3.0));
}
else
{
(sf25 = float2(4.0, 3.0));
}
(sf24 = sf25);
}
(sd35._ubrush = f_pick(sf24, sd39.w));
(sd35._udry = 0.720000029);
(sd35._ualpha *= 0.899999976);
(sd35._uheight = 0.75);
}
else
{
bool sf26 = (_uuPass != 3);
[branch] if ((!sf26))
{
float sf27 = {0};
[branch] if (((_uuMode == 1) || sd3b))
{
(sf27 = 0.300000012);
}
else
{
(sf27 = 1.0);
}
(sf26 = (sd39.x > ((0.0399999991 + (0.159999996 * sd5c)) * sf27)));
}
[branch] if (sf26)
{
(sd35._ualpha = 0.0);
return;
}
(sd5a = (lerp(sd5a, _uuTubes[9], 0.600000024) + float3(0.0500000007, 0.0, 0.00400000019)));
(sd5a = f_broken_float4(sd5a, float3(0.0399999991, 0.00999999978, 0.200000003), sd38));
(sd35._ubrush = f_pick(float2(4.0, 3.0), sd39.w));
(sd35._udry = 0.949999988);
(sd35._uwid *= 0.850000024);
(sd35._uheight = 1.0);
}
{ [loop] for(int sd6c = {0}; (sd6c < _uuLightCount); (sd6c++))
{
float4 sd6d = _uuLights[int_ctor(clamp(float_ctor_int(sd6c), 0.0, 11.0))];
bool sf28 = (sd6d.w > 1.5);
[branch] if ((!sf28))
{
bool sf29 = (_uuMode == 1);
[branch] if (sf29)
{
(sf29 = (sd6d.w < 0.5));
}
(sf28 = sf29);
}
[branch] if (sf28)
{
continue;
}
float sd6e = ((sd36._up.x - sd6d.x) / ((sd6d.z * (0.699999988 + (0.899999976 * sd3f))) + 8.0));
float sd6f = ((exp(((-sd6e) * sd6e)) * f_ramp_(0.0, 24.0, sd3d)) * (0.550000012 + (0.449999988 * sd3f)));
[branch] if ((sd38.y < (sd6f * 0.75)))
{
float3 sf2a = {0, 0, 0};
[branch] if ((sd6d.w < 0.5))
{
(sf2a = _uuTubes[4]);
}
else
{
(sf2a = _uuTubes[6]);
}
(sd5a = lerp(sd5a, sf2a, 0.800000012));
(sd5a.x += 0.0199999996);
(sd35._ulen *= 0.800000012);
(sd35._udry *= 0.5);
(sd35._uheight = 1.20000005);
}
}
}
(sd35._ulab = sd5a);
(sd35._ulab2 = (sd5a + float3(0.0350000001, 0.0, 0.00400000019)));
}
float2 f_slope(in float2 sd71)
{
float2 sd72 = {0.0, 0.0};
{
int sf2b = {0};
[branch] if ((_uuTurn < 1.0))
{
(sf2b = 0);
}
else
{
(sf2b = 1);
}
int sd73 = sf2b;
bool seb0 = (sd73 < 2);
{ for(; seb0; )
{
{
float sf2c = {0};
[branch] if ((sd73 == 0))
{
(sf2c = _uuSky.x);
}
else
{
(sf2c = _uuSky.y);
}
float sd74 = sf2c;
float2 sd75 = {0.0, 0.0};
{ [loop] for(int sd76 = {0}; (sd76 < (4 + min(_uuPass, 0))); (sd76++))
{
float sf2d = {0};
[branch] if (((sd76 % 2) == 0))
{
(sf2d = (11.0 + 0.0));
}
else
{
(sf2d = (-11.0 + 0.0));
}
float sd77 = sf2d;
float2 sf2e = {0, 0};
[branch] if ((sd76 < 2))
{
(sf2e = (vec2_ctor(sd77, 0.0) + float2(0.0, 0.0)));
}
else
{
(sf2e = (vec2_ctor(0.0, sd77) + float2(0.0, 0.0)));
}
float2 sd78 = (sd71 + sf2e);
float sd79 = f_heap(sd78, f_strata_int(f_windAt(sd78, sd74), 4), _uuCloudy, sd74);
[branch] if (((sd76 % 2) == 1))
{
(sd79 = ((-sd79) + 0.0));
}
[branch] if ((sd76 < 2))
{
(sd75.x += (sd79 + 0.0));
}
else
{
(sd75.y += (sd79 + 0.0));
}
}
}
float2 sf2f = {0, 0};
bool sf30 = (sd73 == 0);
[branch] if ((!sf30))
{
(sf30 = (_uuTurn >= 1.0));
}
[branch] if (sf30)
{
(sf2f = sd75);
}
else
{
(sf2f = lerp(sd72, sd75, _uuTurn));
}
(sd72 = sf2f);
}
(sd73++);
(seb0 = (sd73 < 2));
}
}
}
return sd72;
}
void f_sky__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 sd7b, in _sField_0 sd7c, in float4 sd7d, in float4 sd7e, in float4 sd7f)
{
float sd80 = {1.0};
bool sd81 = (sd7c._umat == 2);
float sd82 = (f_lit(sd7c._un) + (0.800000012 * (f_grain_uint((sd7c._up * 0.0219999999), 24) - 0.5)));
float3 sf31 = {0, 0, 0};
[branch] if (sd81)
{
(sf31 = f_glow(sd7c._up, lerp(lerp(sd7c._ulab, _uuTubes[2], (0.400000006 * f_ramp_(-0.100000001, 0.200000003, sd82))), _uuTubes[3], (0.75 * f_fall(-0.0199999996, -0.419999987, sd82)))));
}
else
{
(sf31 = f_skyAt(sd7c._up, sd7c._ulab));
}
float3 sd83 = sf31;
float sf32 = {0};
[branch] if (sd81)
{
(sf32 = 1.0);
}
else
{
(sf32 = f_ramp_(0.0199999996, 0.0700000003, distance(sd83, sd7c._ulab)));
}
float sd84 = sf32;
float sd85 = f_ramp_(0.349999994, 1.0, (sd7c._up.y / max(_uuHorizon, 200.0)));
float sd86 = lerp(1.0, 0.550000012, sd85);
float sf33 = {0};
[branch] if ((_uuMode == 1))
{
(sf33 = 0.00600000005);
}
else
{
(sf33 = 0.00899999961);
}
float sd87 = f_grain_uint((sd7c._up * sf33), 31);
float sf34 = {0};
[branch] if ((_uuMode == 1))
{
(sf34 = (0.300000012 + (0.349999994 * sd87)));
}
else
{
(sf34 = (0.100000001 + (0.600000024 * sd87)));
}
float sf35 = {0};
[branch] if ((_uuMode == 1))
{
(sf35 = lerp(1.0, 0.100000001, f_ramp_(0.119999997, 0.5, (sd7c._up.y / max(_uuHorizon, 200.0)))));
}
else
{
(sf35 = lerp(1.0, 0.349999994, sd85));
}
(sd7b._uang = (((-sf34) * sf35) + (f_even(sd7f.x) * 0.25999999)));
(sd7b._ubend = (f_even(sd7f.y) * lerp(0.180000007, 0.550000012, sd84)));
bool sf37 = (_uuMode == 0);
[branch] if (sf37)
{
(sf37 = (!sd81));
}
bool sf36 = sf37;
[branch] if (sf36)
{
(sf36 = (sd84 > 0.0500000007));
}
[branch] if (sf36)
{
float2 sd88 = f_slope(sd7c._up);
float sd89 = (sd7b._uang + (0.349999994 * f_even(sd7f.x)));
float sd8a = ((f_angle(vec2_ctor((-sd88.y), sd88.x)) + (0.219999999 * f_even(sd7f.x))) + (0.5 * f_even(f_grain_uint(((sd7c._up * 0.0125000002) + 3.0), 30))));
float2 sd8b = f_half_(lerp(f_dbl(vec2_ctor(cos(sd89), sin(sd89))), f_dbl(vec2_ctor(cos(sd8a), sin(sd8a))), (((0.850000024 * sd84) * f_ramp_(0.00600000005, 0.0350000001, length(sd88))) * (1.0 - (0.550000012 * sd85)))));
(sd7b._uang = atan_emu(sd8b.y, sd8b.x));
(sd80 = f_ramp_(0.0299999993, 0.239999995, abs(sd8b.x)));
}
bool sf39 = (_uuStorm > 0.0);
[branch] if (sf39)
{
(sf39 = (!sd81));
}
bool sf38 = sf39;
[branch] if (sf38)
{
(sf38 = (sd7c._uconf > 0.600000024));
}
[branch] if (sf38)
{
(sd7b._uang = (atan_emu(sd7c._udir.y, sd7c._udir.x) + (f_even(sd7f.x) * 0.140000001)));
}
bool sf3a = (_uuMode == 0);
[branch] if (sf3a)
{
(sf3a = (!sd81));
}
bool sd8c = sf3a;
float sd8d = (1.0 - (0.649999976 * sd85));
[branch] if (sd8c)
{
float sd8e = f_lucky_uint(((sd7c._up * float2(0.00600000005, 0.00850000046)) + 21.0), 60);
(sd83 += ((((1.0 - sd84) * sd8d) * float3(-0.075000003, 0.0, -0.0199999996)) * f_ramp_(0.5, 0.74000001, sd8e)));
}
float3 sf3b = {0, 0, 0};
[branch] if (sd8c)
{
(sf3b = (lerp(float3(0.075000003, 0.0240000002, 0.170000002), float3(0.061999999, 0.0160000008, 0.140000001), sd84) * lerp(1.0, 0.600000024, sd85)));
}
else
{
(sf3b = lerp(float3(0.0299999993, 0.0120000001, 0.0700000003), float3(0.0549999997, 0.0140000004, 0.119999997), sd84));
}
(sd83 = f_broken_float4(sd83, sf3b, sd7e));
bool sf3d = sd8c;
[branch] if (sf3d)
{
(sf3d = (_uuPass > 0));
}
bool sf3c = sf3d;
[branch] if (sf3c)
{
(sf3c = (sd7f.w < 0.340000004));
}
bool sd8f = sf3c;
bool sf41 = sd8c;
[branch] if (sf41)
{
(sf41 = (_uuPass > 0));
}
bool sf40 = sf41;
[branch] if (sf40)
{
(sf40 = (!sd8f));
}
bool sf3f = sf40;
[branch] if (sf3f)
{
(sf3f = (sd84 < 0.5));
}
bool sf3e = sf3f;
[branch] if (sf3e)
{
(sf3e = (sd7e.y > 0.899999976));
}
bool sd90 = sf3e;
bool sf43 = sd8c;
[branch] if (sf43)
{
(sf43 = (_uuPass > 0));
}
bool sf42 = sf43;
[branch] if (sf42)
{
bool sf44 = sd8f;
[branch] if ((!sf44))
{
(sf44 = (sd7e.y > 0.899999976));
}
(sf42 = sf44);
}
[branch] if (sf42)
{
(sd80 *= f_ramp_(0.0, 0.159999996, abs((sd84 - 0.5))));
}
[branch] if (sd8f)
{
float sf45 = {0};
[branch] if ((sd84 < 0.5))
{
(sf45 = (lerp(0.180000007, 0.800000012, sd7d.y) * lerp(0.300000012, 1.0, sd8d)));
}
else
{
float sf46 = {0};
[branch] if ((sd7d.x < 0.5))
{
(sf46 = 1.0);
}
else
{
(sf46 = -1.0);
}
(sf45 = (sd7b._uang + ((sf46 * lerp(0.25, 0.649999976, sd7d.y)) * sd8d)));
}
(sd7b._uang = sf45);
}
[branch] if (sd90)
{
(sd83 = lerp(sd83, _uuTubes[2], (0.5 * sd8d)));
}
bool sf47 = sd8c;
[branch] if (sf47)
{
(sf47 = (_uuPass == 0));
}
[branch] if (sf47)
{
(sd83 = lerp(sd83, float3(0.800000012, 0.00400000019, 0.0320000015), (0.400000006 * sd8d)));
}
[branch] if ((_uuPass == 0))
{
(sd83.x -= 0.0250000004);
(sd7b._ulab = sd83);
(sd7b._ulab2 = (sd83 + float3(0.0299999993, 0.0, 0.00400000019)));
(sd7b._ulen = (78.0 * lerp(1.0, 0.699999988, sd85)));
(sd7b._uwid = (24.0 * lerp(1.0, 0.699999988, sd85)));
(sd7b._ubrush = f_pick(float2(12.0, 3.0), sd7e.w));
(sd7b._udry = 0.449999988);
(sd7b._uheight = 0.140000001);
[branch] if (sd81)
{
(sd7b._ulen = 44.0);
(sd7b._uwid = 20.0);
(sc92 = 6.0);
}
return;
}
float sf48 = {0};
[branch] if ((_uuPass == 1))
{
float sf49 = {0};
[branch] if (sd81)
{
(sf49 = 0.620000005);
}
else
{
(sf49 = lerp(0.439999998, 0.620000005, sd85));
}
(sf48 = sf49);
}
else
{
float sf4a = {0};
[branch] if ((_uuPass == 2))
{
(sf4a = (0.180000007 + (0.300000012 * sd84)));
}
else
{
(sf4a = (0.0399999991 + (0.140000001 * sd84)));
}
(sf48 = sf4a);
}
float sd91 = sf48;
[branch] if ((_uuMode == 1))
{
float sf4b = {0};
[branch] if ((_uuPass == 1))
{
(sf4b = 0.449999988);
}
else
{
(sf4b = 0.300000012);
}
(sd91 *= sf4b);
}
[branch] if ((_uuPass > 1))
{
(sd80 *= f_ramp_(0.0, 0.0500000007, (sd91 - sd7f.z)));
}
bool sf4d = (sd7f.z > sd91);
[branch] if ((!sf4d))
{
(sf4d = (_uuPass > 3));
}
bool sf4c = sf4d;
[branch] if ((!sf4c))
{
(sf4c = (sd80 < 0.0199999996));
}
[branch] if (sf4c)
{
(sd7b._ualpha = 0.0);
return;
}
float sf4e = {0};
[branch] if ((_uuPass == 1))
{
(sf4e = 0.0);
}
else
{
(sf4e = ((0.0299999993 * sd84) + 0.00999999978));
}
(sd83.x += sf4e);
(sd7b._ulen = (lerp(30.0, 72.0, sd7d.z) * sd86));
(sd7b._uwid = (lerp(9.0, 17.0, sd7d.w) * sd86));
bool sf4f = (_uuMode == 0);
[branch] if (sf4f)
{
(sf4f = (_uuPass == 1));
}
[branch] if (sf4f)
{
(sd7b._ulen *= lerp(1.35000002, 1.10000002, sd84));
(sd7b._uwid *= 1.25);
}
[branch] if ((_uuPass > 1))
{
(sd7b._ulen *= 0.800000012);
(sd7b._uwid *= 0.720000029);
}
[branch] if (sd90)
{
(sd7b._ulen *= 0.620000005);
}
bool sf50 = (_uuMode == 0);
[branch] if (sf50)
{
(sf50 = (sd7e.z < 0.959999979));
}
[branch] if (sf50)
{
float sd92 = max(((sd83.x - 0.867999971) + (0.0199999996 * sd7e.x)), 0.0);
(sd83.x -= sd92);
(sd83.yz *= (1.0 - min((5.0 * sd92), 0.300000012)));
}
(sd7b._ulab = sd83);
float sf51 = {0};
[branch] if ((_uuMode == 0))
{
(sf51 = 0.0120000001);
}
else
{
(sf51 = 0.0250000004);
}
(sd7b._ulab2 = (sd83 + vec3_ctor(sf51, 0.00200000009, 0.00600000005)));
(sd7b._ualpha = (0.879999995 * sd80));
float2 sf52 = {0, 0};
[branch] if ((_uuPass == 3))
{
(sf52 = float2(4.0, 3.0));
}
else
{
float2 sf53 = {0, 0};
[branch] if ((sd7e.w < 0.449999988))
{
(sf53 = float2(0.0, 4.0));
}
else
{
(sf53 = float2(12.0, 3.0));
}
(sf52 = sf53);
}
(sd7b._ubrush = f_pick(sf52, sd7f.w));
float sf54 = {0};
[branch] if ((_uuPass == 3))
{
(sf54 = 0.899999976);
}
else
{
(sf54 = 0.620000005);
}
(sd7b._udry = sf54);
float sf55 = {0};
[branch] if ((_uuMode == 2))
{
(sf55 = lerp(0.219999999, 0.519999981, sd84));
}
else
{
(sf55 = lerp(0.159999996, 0.419999987, sd84));
}
(sd7b._uheight = sf55);
[branch] if (sd81)
{
(sd7b._ulen *= 0.800000012);
float sf56 = {0};
[branch] if ((sd7f.y < 0.5))
{
(sf56 = 4.0);
}
else
{
(sf56 = 14.0);
}
(sc92 = sf56);
}
bool sf57 = (_uuMode == 1);
[branch] if (sf57)
{
(sf57 = (!sd81));
}
[branch] if (sf57)
{
float sd93 = sd7e.w;
float sd94 = (0.5 * (1.0 - (0.449999988 * sd85)));
float sd95 = f_ramp_(-0.00400000019, 0.0299999993, sd83.z);
float3 sf58 = {0, 0, 0};
[branch] if ((sd93 < 0.200000003))
{
(sf58 = lerp(sd83, lerp((_uuTubes[15] + float3(0.0599999987, -0.0199999996, 0.0)), _uuTubes[14], sd95), sd94));
}
else
{
float3 sf59 = {0, 0, 0};
[branch] if ((sd93 < 0.379999995))
{
(sf59 = lerp(sd83, (_uuTubes[11] + float3(0.119999997, 0.0, 0.0)), (sd94 * 0.800000012)));
}
else
{
float3 sf5a = {0, 0, 0};
[branch] if ((sd93 < 0.579999983))
{
(sf5a = lerp(sd83, lerp((_uuTubes[19] + float3(-0.0299999993, 0.0, -0.00600000005)), (_uuTubes[0] + float3(-0.0199999996, 0.0, 0.0)), sd95), sd94));
}
else
{
float3 sf5b = {0, 0, 0};
[branch] if ((sd93 < 0.680000007))
{
(sf5b = lerp(sd83, lerp((_uuTubes[1] + float3(0.0500000007, 0.0, 0.00400000019)), (_uuTubes[2] + float3(0.0199999996, 0.0, 0.00999999978)), sd95), sd94));
}
else
{
(sf5b = sd83);
}
(sf5a = sf5b);
}
(sf59 = sf5a);
}
(sf58 = sf59);
}
(sd83 = sf58);
(sd83.x += (0.0500000007 * f_even(sd7e.x)));
float sf5c = {0};
[branch] if ((_uuPass == 1))
{
(sf5c = 2.0999999);
}
else
{
(sf5c = 1.60000002);
}
(sd7b._ulen *= sf5c);
float sf5d = {0};
[branch] if ((_uuPass == 1))
{
(sf5d = 1.89999998);
}
else
{
(sf5d = 1.10000002);
}
(sd7b._uwid *= sf5d);
float2 sf5e = {0, 0};
[branch] if ((_uuPass == 1))
{
(sf5e = float2(12.0, 3.0));
}
else
{
(sf5e = float2(4.0, 3.0));
}
(sd7b._ubrush = f_pick(sf5e, sd7f.w));
(sd7b._ualpha = (0.74000001 * sd80));
(sd7b._udry = 0.550000012);
(sd7b._uheight = 0.119999997);
(sd7b._ulab = sd83);
(sd7b._ulab2 = (sd83 + float3(0.0140000004, 0.0, 0.00200000009)));
}
}
void f_hair__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 sd97, in _sField_0 sd98, in float4 sd99, in float4 sd9a, in float4 sd9b)
{
[branch] if ((_uuFaces > 0))
{
float4 sd9c = f_headAt(sd98._up);
float sd9d = f_brushFor_float4(sd9c);
bool sf5f = (_uuPass == 4);
[branch] if ((!sf5f))
{
float sf60 = {0};
[branch] if ((_uuPass == 5))
{
(sf60 = 1.0);
}
else
{
float sf61 = {0};
[branch] if ((_uuPass == 1))
{
(sf61 = (0.239999995 / (sd9d * sd9d)));
}
else
{
(sf61 = (0.0450000018 / sd9d));
}
(sf60 = sf61);
}
(sf5f = (sd9b.z > sf60));
}
[branch] if (sf5f)
{
(sd97._ualpha = 0.0);
return;
}
float sd9e = (atan_emu(sd98._udir.y, sd98._udir.x) + (0.25999999 * f_even(f_grain_uint(((sd98._up * 0.0130000003) / sd9d), 49))));
float sd9f = f_grain_uint(((vec2_ctor((dot(sd98._up, vec2_ctor((-sd98._udir.y), sd98._udir.x)) * 0.0480000004), (dot(sd98._up, sd98._udir) * 0.00700000022)) / sd9d) + 7.0), 47);
float sda0 = (f_lit(sd98._un) + (0.899999976 * (sd9f - 0.5)));
bool sda1 = (f_matAt((sd98._up + ((f_unit_(((sd9c.xy - sd98._up) + 9.99999975e-05)) * 17.0) * sd9d))) == 11);
float3 sda2 = f_shine(sd98._ulab, sda0, 1.10000002);
(sda2 = lerp(sda2, (_uuTubes[17] + float3(-0.0299999993, 0.0240000002, 0.0)), (0.460000008 * f_fall(0.439999998, 0.25999999, sd9f))));
(sda2 = lerp(sda2, _uuTubes[16], ((0.300000012 * f_ramp_(0.579999983, 0.75999999, sd9f)) * f_ramp_(-0.150000006, 0.25, f_lit(sd98._un)))));
[branch] if (sda1)
{
(sda2.x -= 0.0599999987);
(sda2 = lerp(sda2, (_uuTubes[17] + float3(-0.0599999987, 0.0140000004, 0.0)), 0.360000014));
}
(sda2 = f_broken_float4(sda2, float3(0.0500000007, 0.0160000008, 0.239999995), sd9a));
(sd97._uang = (sd9e + (f_even(sd9b.x) * 0.129999995)));
float sf62 = {0};
[branch] if ((f_grain_uint((sd98._up * 0.0109999999), 48) < 0.5))
{
(sf62 = -1.0);
}
else
{
(sf62 = 1.0);
}
(sd97._ubend = (sf62 * lerp(0.0500000007, 0.550000012, sd9b.y)));
[branch] if ((_uuPass == 5))
{
(sda2.x -= 0.0399999991);
(sd97._ulen = (58.0 * max(sd9d, 0.800000012)));
(sd97._uwid = (26.0 * max(sd9d, 0.949999988)));
(sd97._ubrush = f_pick(float2(0.0, 4.0), sd9a.w));
(sd97._udry = 0.119999997);
(sd97._uheight = 0.300000012);
}
else
{
[branch] if ((_uuPass == 1))
{
(sd97._ulen = (lerp(40.0, 88.0, sd99.z) * sd9d));
(sd97._uwid = (lerp(10.0, 19.0, sd99.w) * sd9d));
float2 sf63 = {0, 0};
[branch] if ((sd9a.w < 0.600000024))
{
(sf63 = float2(0.0, 4.0));
}
else
{
(sf63 = float2(4.0, 3.0));
}
(sd97._ubrush = f_pick(sf63, sd9b.w));
(sd97._udry = 0.280000001);
(sd97._uheight = 1.0);
}
else
{
bool sf64 = (sd9a.z < 0.5);
[branch] if (sf64)
{
(sf64 = (!sda1));
}
bool sda3 = sf64;
float3 sf65 = {0, 0, 0};
[branch] if (sda3)
{
float3 sf66 = {0, 0, 0};
[branch] if ((sd9a.w < 0.349999994))
{
(sf66 = _uuTubes[1]);
}
else
{
(sf66 = _uuTubes[16]);
}
(sf65 = lerp((sda2 + float3(0.0599999987, 0.0, 0.00999999978)), sf66, 0.25999999));
}
else
{
(sf65 = (sda2 - float3(0.0700000003, -0.00600000005, 0.0199999996)));
}
(sda2 = sf65);
(sd97._uang = sd9e);
(sd97._ulen = (lerp(34.0, 70.0, sd99.z) * sd9d));
(sd97._uwid = (lerp(4.5, 8.0, sd99.w) * sd9d));
(sd97._ubrush = f_pick(float2(4.0, 3.0), sd9b.w));
(sd97._udry = 0.5);
(sd97._uheight = 1.0);
}
}
(sd97._ulab = sda2);
(sd97._ulab2 = (sda2 + float3(0.0700000003, 0.00400000019, 0.0219999999)));
(sc92 = (9.0 * sd9d));
return;
}
float sda4 = (f_lit(sd98._un) + (0.699999988 * (f_grain_uint((sd98._up * 0.0299999993), 49) - 0.5)));
float sf67 = {0};
[branch] if ((_uuPlace == 3))
{
(sf67 = 1.0);
}
else
{
(sf67 = 0.620000005);
}
float sda5 = sf67;
float3 sda6 = f_shine(sd98._ulab, sda4, 1.29999995);
(sda6 = lerp(sda6, _uuTubes[17], (0.340000004 * f_fall(0.0, -0.5, sda4))));
(sda6 = lerp(sda6, _uuTubes[16], (0.219999999 * f_ramp_(0.0500000007, 0.400000006, sda4))));
(sd97._uang = (atan_emu(sd98._udir.y, sd98._udir.x) + (f_even(sd9b.x) * 0.239999995)));
(sd97._ubend = (f_even(sd9b.y) * 0.600000024));
float sf68 = {0};
[branch] if ((_uuPass == 5))
{
(sf68 = 0.0299999993);
}
else
{
(sf68 = 0.0599999987);
}
(sda6 = f_broken_float4(sda6, vec3_ctor(sf68, 0.0160000008, 0.239999995), sd9a));
[branch] if ((_uuPass == 5))
{
(sda6.x -= 0.0500000007);
(sd97._ulen = (40.0 * sda5));
(sd97._uwid = (15.0 * sda5));
(sd97._ubrush = f_pick(float2(12.0, 3.0), sd9a.w));
(sd97._udry = 0.300000012);
(sd97._uheight = 0.300000012);
}
else
{
bool sf69 = (_uuPass == 4);
[branch] if ((!sf69))
{
bool sf6a = (_uuPass > 1);
[branch] if (sf6a)
{
(sf6a = (sd9b.z > 0.400000006));
}
(sf69 = sf6a);
}
[branch] if (sf69)
{
(sd97._ualpha = 0.0);
return;
}
(sd97._ulen = (lerp(28.0, 64.0, sd99.z) * sda5));
(sd97._uwid = (lerp(6.0, 11.0, sd99.w) * sda5));
[branch] if ((_uuPass > 1))
{
(sda6 += float3(0.0700000003, 0.0, 0.0199999996));
[branch] if ((sd9a.w > 0.800000012))
{
(sda6 = lerp(sda6, _uuTubes[15], 0.400000006));
}
(sd97._uwid *= 0.699999988);
}
float2 sf6b = {0, 0};
[branch] if ((sd9a.w < 0.600000024))
{
(sf6b = float2(4.0, 3.0));
}
else
{
(sf6b = float2(0.0, 4.0));
}
(sd97._ubrush = f_pick(sf6b, sd9b.w));
(sd97._udry = 0.550000012);
(sd97._uheight = 0.899999976);
}
(sd97._ulab = sda6);
(sd97._ulab2 = (sda6 + float3(0.0399999991, 0.0, 0.00999999978)));
(sc92 = 5.0);
}
void f_leaves__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 sda8, in _sField_0 sda9, in float4 sdaa, in float4 sdab, in float4 sdac)
{
bool sf6c = (_uuPlace == 3);
[branch] if ((!sf6c))
{
(sf6c = (sda9._uglow > 0.00999999978));
}
[branch] if (sf6c)
{
f_hair__sTouch_0__sField_0_float4_float4_float4(sda8, sda9, sdaa, sdab, sdac);
return;
}
float sf6d = {0};
[branch] if ((sda9._ubulge < 0.0500000007))
{
(sf6d = 1.0);
}
else
{
(sf6d = 0.0);
}
float sdad = sf6d;
float sf6e = {0};
bool sf6f = (sda9._ubulge < 0.0199999996);
[branch] if (sf6f)
{
(sf6f = (sda9._udetail < 0.449999988));
}
[branch] if (sf6f)
{
(sf6e = 1.0);
}
else
{
(sf6e = 0.0);
}
float sdae = sf6e;
float sdaf = f_ramp_(0.550000012, 0.75, sda9._udetail);
float sdb0 = (1.0 - (0.419999987 * f_ramp_(0.5, 0.850000024, sda9._udetail)));
float sdb1 = ((f_grain_uint((sda9._up * 0.0340000018), 47) * 0.649999976) + (f_grain_uint((sda9._up * 0.075000003), 48) * 0.349999994));
float sdb2 = ((f_lit(sda9._un) + (1.5 * (sdb1 - 0.5))) - 0.0599999987);
float3 sdb3 = f_shine(sda9._ulab, sdb2, 1.25);
float sdb5 = length(sda9._ulab.yz);
(sdb3 = lerp(sdb3, _uuTubes[13], ((0.5 * f_fall(-0.100000001, -0.5, sdb2)) * f_ramp_(0.0199999996, 0.0599999987, sdb5))));
(sdb3 = lerp(sdb3, _uuTubes[12], (0.319999993 * f_ramp_(0.100000001, 0.400000006, sdb2))));
(sdb3 = lerp(sdb3, sda9._ulab, (0.550000012 * sdaf)));
[branch] if ((_uuMode == 0))
{
float sdb6 = (f_ramp_(0.0120000001, 0.0450000018, (sda9._ulab.z - sda9._ulab.y)) * (1.0 - (0.600000024 * sdae)));
float sdb7 = f_grain_uint(((sda9._up * 0.0209999997) + 7.0), 52);
float2 sdb8 = (lerp(float2(-0.0860000029, 0.0399999991), float2(-0.0359999985, 0.0979999974), f_ramp_(0.340000004, 0.660000026, sdb7)) * (0.800000012 + (0.449999988 * f_ramp_(0.349999994, 0.649999976, sdb3.x))));
(sdb3 = lerp(sdb3, f_dusk(vec3_ctor((sdb3.x + 0.0149999997), sdb8)), (0.550000012 * sdb6)));
(sdb3 = lerp(sdb3, f_dusk(float3(0.689999998, 0.0140000004, 0.104000002)), ((0.340000004 * sdb6) * f_ramp_(0.620000005, 0.800000012, f_grain_uint(((sda9._up * 0.0299999993) + 3.0), 53)))));
(sdb3 = lerp(sdb3, f_dusk(float3(0.439999998, -0.0299999993, -0.0340000018)), ((0.449999988 * sdb6) * f_fall(-0.119999997, -0.550000012, sdb2))));
}
float sf70 = {0};
[branch] if ((length(sda9._un.xy) > 0.0500000007))
{
(sf70 = atan_emu(sda9._un.y, sda9._un.x));
}
else
{
(sf70 = -1.20000005);
}
float sdb9 = sf70;
(sda8._uang = (sdb9 + (f_even(sdac.x) * 0.899999976)));
(sda8._ubend = (f_even(sdac.y) * 0.400000006));
[branch] if ((_uuPass == 5))
{
(sdb3 = lerp(sdb3, _uuTubes[13], (0.349999994 * (1.0 - (0.75 * max(sdae, sdaf))))));
(sdb3.x -= (0.0500000007 - (0.0299999993 * sdae)));
(sdb3 = f_broken_float4(sdb3, float3(0.0500000007, 0.0120000001, 0.25), sdab));
(sda8._ulab = sdb3);
(sda8._ulab2 = (sdb3 + float3(0.0399999991, -0.00400000019, 0.0120000001)));
(sda8._ulen = (33.0 * sdb0));
(sda8._uwid = (18.0 * sdb0));
(sda8._ubrush = f_pick(float2(0.0, 4.0), sdab.w));
(sda8._udry = 0.140000001);
(sda8._uheight = 0.349999994);
(sc92 = 5.0);
return;
}
(sdb3 = lerp(sdb3, sda9._ulab, (0.400000006 * sdad)));
float sdba = ((f_even(sdab.x) * 0.075000003) * (1.0 - (0.5 * sdae)));
(sdb3 = f_hueShift(sdb3, (f_even(sdab.y) * 0.239999995), (1.0 + (f_even(sdab.z) * 0.280000001))));
(sdb3 += vec3_ctor(sdba, (0.0299999993 * sdba), (0.159999996 * sdba)));
[branch] if ((sdae > 0.5))
{
float3 sf71 = {0, 0, 0};
[branch] if ((sdab.w < 0.5))
{
(sf71 = _uuTubes[19]);
}
else
{
float3 sf72 = {0, 0, 0};
[branch] if ((sdab.w < 0.800000012))
{
(sf72 = _uuTubes[11]);
}
else
{
(sf72 = _uuTubes[1]);
}
(sf71 = sf72);
}
(sdb3 = lerp(sdb3, sf71, 0.219999999));
}
(sda8._ulen = ((lerp(10.0, 23.0, sdaa.z) * lerp(1.0, 0.699999988, sdad)) * sdb0));
(sda8._uwid = ((lerp(6.0, 12.0, sdaa.w) * lerp(1.0, 0.600000024, sdad)) * sdb0));
float2 sf73 = {0, 0};
[branch] if ((sdab.w < 0.550000012))
{
(sf73 = float2(0.0, 4.0));
}
else
{
(sf73 = float2(7.0, 3.0));
}
(sda8._ubrush = f_pick(sf73, sdac.w));
(sda8._udry = 0.550000012);
(sda8._uheight = 0.899999976);
bool sf74 = (sdac.z < 0.0500000007);
[branch] if (sf74)
{
(sf74 = (sdad < 0.5));
}
[branch] if (sf74)
{
float3 sf75 = {0, 0, 0};
[branch] if ((sdac.w < 0.400000006))
{
(sf75 = _uuTubes[15]);
}
else
{
float3 sf76 = {0, 0, 0};
[branch] if ((sdac.w < 0.699999988))
{
(sf76 = (_uuTubes[14] + float3(-0.180000007, 0.0199999996, 0.0)));
}
else
{
(sf76 = _uuTubes[17]);
}
(sf75 = sf76);
}
(sdb3 = lerp(sdb3, sf75, 0.600000024));
}
[branch] if ((_uuPass == 2))
{
float sf77 = {0};
[branch] if ((sdae > 0.5))
{
(sf77 = 0.25);
}
else
{
(sf77 = (0.200000003 + (0.75 * f_ramp_(-0.150000006, 0.349999994, sdb2))));
}
[branch] if ((sdac.z > sf77))
{
(sda8._ualpha = 0.0);
return;
}
(sdb3.x += (0.0450000018 * (1.0 - (0.600000024 * sdae))));
(sdb3.yz *= 1.12);
(sdb3.z += 0.0120000001);
(sda8._ulen *= 0.720000029);
(sda8._uwid *= 0.720000029);
}
[branch] if ((_uuPass == 3))
{
bool sf78 = (sdac.z > (0.419999987 * f_ramp_(0.0, 0.449999988, sdb2)));
[branch] if ((!sf78))
{
(sf78 = (sdae > 0.5));
}
[branch] if (sf78)
{
(sda8._ualpha = 0.0);
return;
}
(sdb3 = (lerp(sdb3, _uuTubes[12], 0.550000012) + float3(0.0549999997, 0.0, 0.0199999996)));
(sda8._ubrush = f_pick(float2(4.0, 3.0), sdac.w));
(sda8._udry = 0.949999988);
(sda8._ulen *= 0.800000012);
(sda8._uwid *= 0.800000012);
(sda8._uheight = 1.10000002);
}
[branch] if ((_uuPass == 4))
{
(sda8._ualpha = 0.0);
return;
}
(sda8._uang += (0.0700000003 * sin(((_uuTime * (0.600000024 + (0.5 * sdab.w))) + (sdac.w * 6.28000021)))));
(sda8._ulab = sdb3);
(sda8._ulab2 = (sdb3 + float3(0.0399999991, -0.00400000019, 0.0120000001)));
float sf79 = {0};
[branch] if ((sdac.y < 0.449999988))
{
(sf79 = 3.0);
}
else
{
(sf79 = 11.0);
}
(sc92 = sf79);
}
void f_snow__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 sdbc, in _sField_0 sdbd, in float4 sdbe, in float4 sdbf, in float4 sdc0)
{
float sdc1 = clamp(((sdbd._up.y - _uuHorizon) / max((800.0 - _uuHorizon), 1.0)), 0.0, 1.0);
float sdc2 = lerp(0.5, 1.10000002, sdc1);
float sdc3 = (1.0 / (0.25 + (0.75 * sdc1)));
float sdc4 = ((f_lucky_uint(vec2_ctor(((sdbd._up.x * 0.00190000003) + (sdbd._up.y * 0.00300000003)), (((sdbd._up.y - _uuHorizon) * 0.0209999997) * sqrt(sdc3))), 34) * 0.620000005) + (f_grain_uint(vec2_ctor((sdbd._up.x * 0.00620000018), ((sdbd._up.y * 0.0549999997) * sqrt(sdc3))), 35) * 0.379999995));
float sdc5 = f_grain_uint((sdbd._up * float2(0.0299999993, 0.0700000003)), 32);
float3 sdc6 = lerp(sdbd._ulab, _uuTubes[22], 0.349999994);
(sdc6 = lerp(sdc6, (_uuTubes[17] + float3(0.0700000003, 0.0, 0.0)), (0.519999981 * f_ramp_(0.479999989, 0.699999988, sdc4))));
(sdc6 = lerp(sdc6, (_uuTubes[14] + float3(-0.0299999993, 0.0, 0.0)), (0.400000006 * f_fall(0.479999989, 0.280000001, sdc4))));
(sdc6 = lerp(sdc6, _uuTubes[1], (0.25999999 * f_ramp_(0.600000024, 0.800000012, sdc5))));
(sdbc._uang = ((-0.0500000007 + (0.200000003 * f_even(f_grain_uint((sdbd._up * 0.00999999978), 33)))) + (f_even(sdc0.x) * 0.219999999)));
(sdbc._ubend = (f_even(sdc0.y) * 0.300000012));
float sf7a = {0};
[branch] if ((_uuMode == 2))
{
(sf7a = ((f_ramp_(0.0, 0.0549999997, ((0.5 * sdbd._ulab.z) - sdbd._ulab.y)) * step(float_ctor_int(sdbd._umat), 6.5)) * step(5.5, float_ctor_int(sdbd._umat))));
}
else
{
(sf7a = 0.0);
}
float sdc7 = sf7a;
float sdc8 = frac((sdbf.w * 7.30999994));
(sdc6 = lerp(sdc6, lerp(_uuTubes[22], (_uuTubes[17] + float3(0.129999995, 0.0, 0.0)), (0.349999994 * f_ramp_(0.449999988, 0.699999988, sdc4))), (0.720000029 * sdc7)));
float sf7b = {0};
[branch] if ((_uuPass == 5))
{
(sf7b = 0.0299999993);
}
else
{
(sf7b = 0.0850000009);
}
(sdc6 = f_broken_float4(sdc6, vec3_ctor(sf7b, 0.0260000005, 0.460000008), sdbf));
float sf7c = {0};
[branch] if ((_uuMode == 2))
{
(sf7c = 1.22000003);
}
else
{
(sf7c = 1.0);
}
(sdc6.yz *= (sf7c * (1.0 - (0.25 * _uuNight))));
bool sf7d = (sdbd._umat == 5);
[branch] if (sf7d)
{
(sf7d = (sdbd._uconf > 0.5));
}
bool sdc9 = sf7d;
bool sf7f = sdc9;
[branch] if (sf7f)
{
(sf7f = (_uuPass != 5));
}
bool sf7e = sf7f;
[branch] if (sf7e)
{
(sf7e = (sdc8 < 0.170000002));
}
bool sdca = sf7e;
bool sf80 = (_uuPass != 5);
[branch] if (sf80)
{
(sf80 = (sdc8 < (0.239999995 * sdc7)));
}
bool sdcb = sf80;
[branch] if (sdc9)
{
(sdbc._uang = (atan_emu(sdbd._udir.y, sdbd._udir.x) + (f_even(sdc0.x) * 0.180000007)));
float3 sf81 = {0, 0, 0};
[branch] if (sdca)
{
(sf81 = (float3(0.449999988, 0.0340000018, 0.0240000002) + (float3(0.0500000007, 0.00999999978, 0.0120000001) * f_even(sdbf.x))));
}
else
{
(sf81 = lerp(sdc6, float3(0.574999988, 0.00200000009, -0.0219999999), 0.720000029));
}
(sdc6 = sf81);
}
[branch] if (sdcb)
{
(sdbc._uang = (-1.45000005 + (0.550000012 * f_even(sdc0.x))));
(sdc6 = (float3(0.5, -0.0219999999, 0.0340000018) + (float3(0.0700000003, 0.00400000019, 0.0120000001) * f_even(sdbf.x))));
}
[branch] if ((_uuPass == 5))
{
(sdc6.x -= 0.0350000001);
(sdbc._ulen = 42.0);
(sdbc._uwid = (12.0 + (7.0 * sdc1)));
(sdbc._ubrush = f_pick(float2(12.0, 3.0), sdbf.w));
(sdbc._udry = 0.300000012);
(sdbc._uheight = 0.300000012);
}
else
{
bool sf83 = (_uuPass == 4);
[branch] if ((!sf83))
{
bool sf84 = (_uuPass == 2);
[branch] if (sf84)
{
(sf84 = (sdc0.z > 0.550000012));
}
(sf83 = sf84);
}
bool sf82 = sf83;
[branch] if ((!sf82))
{
bool sf85 = (_uuPass == 3);
[branch] if (sf85)
{
(sf85 = (sdc0.z > 0.280000001));
}
(sf82 = sf85);
}
[branch] if (sf82)
{
(sdbc._ualpha = 0.0);
return;
}
[branch] if ((_uuPass > 1))
{
(sdc6.x += 0.0350000001);
}
(sdbc._ulen = (lerp(16.0, 58.0, (sdbe.z * sdbe.z)) * sdc2));
float sf86 = {0};
[branch] if ((_uuPass > 1))
{
(sf86 = 0.699999988);
}
else
{
(sf86 = 1.0);
}
(sdbc._uwid = ((lerp(5.0, 11.5, sdbe.w) * sdc2) * sf86));
[branch] if (sdca)
{
(sdbc._ulen = (lerp(40.0, 74.0, sdbe.z) * sdc2));
(sdbc._uwid *= 0.720000029);
}
[branch] if (sdcb)
{
(sdbc._ulen = (lerp(12.0, 27.0, sdbe.z) * sdc2));
(sdbc._uwid = (lerp(3.4000001, 5.5999999, sdbe.w) * sdc2));
}
float2 sf87 = {0, 0};
[branch] if ((_uuPass == 3))
{
(sf87 = float2(4.0, 3.0));
}
else
{
float2 sf88 = {0, 0};
[branch] if ((sdbf.w < 0.600000024))
{
(sf88 = float2(0.0, 4.0));
}
else
{
(sf88 = float2(7.0, 3.0));
}
(sf87 = sf88);
}
(sdbc._ubrush = f_pick(sf87, sdc0.w));
float sf89 = {0};
[branch] if ((_uuPass == 3))
{
(sf89 = 0.949999988);
}
else
{
(sf89 = 0.600000024);
}
(sdbc._udry = sf89);
(sdbc._uheight = 1.0);
}
(sdbc._ulab = sdc6);
(sdbc._ulab2 = (sdc6 + float3(0.0350000001, 0.00400000019, 0.00400000019)));
[branch] if ((sdbd._upart != 0))
{
(sc92 = (6.0 * sdc2));
}
}
void f_meadow__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 sdcd, in _sField_0 sdce, in float4 sdcf, in float4 sdd0, in float4 sdd1)
{
bool sf8a = (_uuMode == 2);
[branch] if ((!sf8a))
{
bool sf8c = (_uuMode == 0);
[branch] if (sf8c)
{
(sf8c = (sdce._ulab.x > 0.779999971));
}
bool sf8b = sf8c;
[branch] if (sf8b)
{
(sf8b = (length(sdce._ulab.yz) < 0.0350000001));
}
(sf8a = sf8b);
}
[branch] if (sf8a)
{
f_snow__sTouch_0__sField_0_float4_float4_float4(sdcd, sdce, sdcf, sdd0, sdd1);
return;
}
float sdd2 = clamp(((sdce._up.y - _uuHorizon) / max((800.0 - _uuHorizon), 1.0)), 0.0, 1.0);
float sdd3 = ((0.219999999 * f_even(f_grain_uint((sdce._up * 0.00800000038), 33))) + 0.119999997);
float3 sdd4 = sdce._ulab;
float sdd5 = ((f_lucky_uint(vec2_ctor(((sdce._up.x * 0.00449999981) + (sdce._up.y * 0.00400000019)), (sdce._up.y * 0.0144999996)), 34) * 0.720000029) + (f_grain_uint((sdce._up * float2(0.0160000008, 0.0450000018)), 35) * 0.280000001));
bool sf8d = (_uuMode == 0);
[branch] if (sf8d)
{
(sf8d = (sdce._umat == 6));
}
[branch] if (sf8d)
{
float sdd6 = f_ramp_(0.0199999996, 0.0700000003, (sdce._ulab.z - sdce._ulab.y));
float sdd7 = lerp(0.300000012, 1.0, f_ramp_(0.0, 0.349999994, sdd2));
float sdd8 = f_lucky_uint((vec2_ctor((sdce._up.x * 0.00850000046), (sdce._up.y * 0.0209999997)) + 11.0), 36);
(sdd4.x -= ((0.0450000018 * sdd6) * sdd7));
(sdd4 = lerp(sdd4, f_dusk(float3(0.764999986, -0.0520000011, 0.128000006)), ((0.620000005 * sdd6) * f_fall(0.469999999, 0.319999993, sdd5))));
(sdd4 = lerp(sdd4, f_dusk(float3(0.469999999, -0.0900000036, 0.0359999985)), (((0.839999974 * sdd6) * sdd7) * f_ramp_(0.460000008, 0.560000002, sdd5))));
(sdd4 = lerp(sdd4, (_uuTubes[17] + float3(-0.0900000036, -0.0199999996, 0.00999999978)), ((0.419999987 * sdd7) * f_ramp_(0.620000005, 0.74000001, sdd5))));
(sdd4 = lerp(sdd4, f_dusk(float3(0.419999987, 0.0399999991, 0.0439999998)), (((0.5 * sdd6) * sdd7) * f_ramp_(0.620000005, 0.75999999, sdd8))));
(sdd4 = lerp(sdd4, f_dusk(float3(0.689999998, 0.0140000004, 0.104000002)), ((0.400000006 * sdd6) * f_fall(0.379999995, 0.239999995, sdd8))));
}
else
{
(sdd4 = lerp(sdd4, (_uuTubes[17] + float3(-0.0199999996, -0.00800000038, 0.0120000001)), (0.379999995 * f_ramp_(0.519999981, 0.699999988, sdd5))));
(sdd4 = lerp(sdd4, (_uuTubes[12] + float3(0.0199999996, 0.0, 0.0120000001)), (0.419999987 * f_fall(0.460000008, 0.280000001, sdd5))));
}
[branch] if ((_uuMode == 1))
{
float sdd9 = exp(((-max((sdce._up.y - _uuHorizon), 0.0)) / 95.0));
(sdd4 = lerp(sdd4, (_uuTubes[19] + float3(0.00999999978, 0.0, 0.0)), (0.800000012 * sdd9)));
(sdd4 = lerp(sdd4, _uuTubes[9], (0.100000001 * (1.0 - sdd9))));
}
(sdcd._uang = (lerp(-0.0500000007, (-1.57079995 + sdd3), f_ramp_(0.0599999987, 0.449999988, (sdd2 + (0.119999997 * f_even(sdcf.x))))) + (f_even(sdd1.x) * 0.379999995)));
(sdcd._ubend = (f_even(sdd1.y) * 0.25));
float sdda = lerp(0.419999987, 1.10000002, sdd2);
[branch] if ((_uuPass == 5))
{
(sdd4.x -= 0.0500000007);
bool sf8e = (_uuMode == 0);
[branch] if (sf8e)
{
(sf8e = (sdce._umat == 6));
}
[branch] if (sf8e)
{
float2 sf8f = {0, 0};
[branch] if ((sdd0.w < 0.360000014))
{
(sf8f = float2(0.0399999991, 0.0439999998));
}
else
{
float2 sf90 = {0, 0};
[branch] if ((sdd0.w < 0.579999983))
{
(sf90 = _uuTubes[17].yz);
}
else
{
(sf90 = float2(-0.0900000036, 0.0359999985));
}
(sf8f = sf90);
}
(sdd4.yz = lerp(sdd4.yz, sf8f, (0.600000024 * f_ramp_(0.0199999996, 0.0700000003, (sdce._ulab.z - sdce._ulab.y)))));
}
(sdd4 = f_broken_float4(sdd4, float3(0.0399999991, 0.0149999997, 0.200000003), sdd0));
(sdcd._uang = (f_even(sdd1.x) * 0.300000012));
(sdcd._ulen = 44.0);
(sdcd._uwid = (15.0 + (9.0 * sdd2)));
(sdcd._ulab = sdd4);
(sdcd._ulab2 = (sdd4 + float3(0.0299999993, 0.0, 0.00999999978)));
float2 sf91 = {0, 0};
[branch] if ((_uuMode == 0))
{
(sf91 = float2(0.0, 4.0));
}
else
{
(sf91 = float2(12.0, 3.0));
}
(sdcd._ubrush = f_pick(sf91, sdd0.w));
float sf92 = {0};
[branch] if ((_uuMode == 0))
{
(sf92 = 0.159999996);
}
else
{
(sf92 = 0.400000006);
}
(sdcd._udry = sf92);
(sdcd._uheight = 0.300000012);
return;
}
[branch] if ((sdce._umat == 5))
{
(sdd4 = lerp(sdce._ulab, (_uuTubes[17] + float3(0.159999996, 0.0, 0.0)), (0.300000012 * f_ramp_(0.5, 0.720000029, sdd5))));
(sdd4 = lerp(sdd4, _uuTubes[14], (0.219999999 * f_fall(0.449999988, 0.25, sdd5))));
float sddb = atan_emu(sdce._udir.y, sdce._udir.x);
bool sddc = (f_idAt(sdce._up).z > 0.00999999978);
float sf93 = {0};
[branch] if ((sdce._uconf < 0.5))
{
(sf93 = (f_even(sdd1.x) * 0.219999999));
}
else
{
float sf94 = {0};
[branch] if (sddc)
{
(sf94 = ((0.300000012 * (sddb - (3.14159989 * floor(((sddb / 3.14159989) + 0.5))))) + (f_even(sdd1.x) * 0.219999999)));
}
else
{
(sf94 = (sddb + (f_even(sdd1.x) * 0.360000014)));
}
(sf93 = sf94);
}
(sdcd._uang = sf93);
}
float sf95 = {0};
[branch] if ((sdce._umat == 5))
{
(sf95 = 0.0379999988);
}
else
{
(sf95 = 0.0850000009);
}
float sddd = (f_even(sdd0.x) * sf95);
(sdd4 = f_hueShift(sdd4, (f_even(sdd0.y) * 0.270000011), (1.0 + (f_even(sdd0.z) * 0.349999994))));
(sdd4 += vec3_ctor(sddd, (0.0199999996 * sddd), (0.129999995 * sddd)));
float sf96 = {0};
[branch] if ((sdce._umat == 5))
{
(sf96 = 0.0199999996);
}
else
{
(sf96 = 0.0599999987);
}
[branch] if ((sdd1.z < sf96))
{
float3 sf97 = {0, 0, 0};
[branch] if ((sdd1.w < 0.5))
{
(sf97 = _uuTubes[15]);
}
else
{
(sf97 = _uuTubes[17]);
}
(sdd4 = lerp(sdd4, sf97, 0.600000024));
}
float sf98 = {0};
[branch] if ((sdce._umat == 5))
{
(sf98 = 1.35000002);
}
else
{
(sf98 = 1.0);
}
(sdcd._ulen = ((lerp(15.0, 32.0, sdcf.z) * sdda) * sf98));
(sdcd._uwid = (lerp(4.5, 9.0, sdcf.w) * sdda));
float2 sf99 = {0, 0};
[branch] if ((sdd0.w < 0.600000024))
{
(sf99 = float2(0.0, 4.0));
}
else
{
(sf99 = float2(7.0, 3.0));
}
(sdcd._ubrush = f_pick(sf99, sdd1.w));
float sf9a = {0};
[branch] if ((sdce._umat == 5))
{
(sf9a = 0.419999987);
}
else
{
(sf9a = 0.550000012);
}
(sdcd._udry = sf9a);
(sdcd._uheight = 0.899999976);
[branch] if ((_uuPass == 2))
{
[branch] if ((sdd1.z > 0.5))
{
(sdcd._ualpha = 0.0);
return;
}
(sdd4.x += 0.0350000001);
(sdd4.yz *= 1.17999995);
(sdcd._uwid *= 0.550000012);
}
[branch] if ((_uuPass == 3))
{
[branch] if ((sdd1.z > 0.239999995))
{
(sdcd._ualpha = 0.0);
return;
}
float3 sf9b = {0, 0, 0};
[branch] if ((sdce._umat == 5))
{
(sf9b = lerp(sdd4, _uuTubes[2], 0.449999988));
}
else
{
(sf9b = (lerp(sdd4, _uuTubes[12], 0.5) + float3(0.0500000007, 0.0, 0.0149999997)));
}
(sdd4 = sf9b);
(sdcd._ubrush = f_pick(float2(4.0, 3.0), sdd1.w));
(sdcd._udry = 0.949999988);
}
[branch] if ((_uuPass == 4))
{
(sdcd._ualpha = 0.0);
return;
}
(sdcd._ulab = sdd4);
(sdcd._ulab2 = (sdd4 + float3(0.0399999991, 0.0, 0.0120000001)));
[branch] if ((sdce._upart != 0))
{
(sc92 = (6.0 * sdda));
}
}
float3 f_normalAt(in float2 sddf)
{
float2 sde0 = gl_texture2DLod(_uuForm, (clamp(sddf, float2(0.0, 0.0), float2(1000.0, 800.0)) / float2(1000.0, 800.0)), 0.0).xy;
return vec3_ctor(sde0, sqrt(max((1.0 - dot(sde0, sde0)), 0.0199999996)));
}
float f_broadLight(in float2 sde2)
{
float sde3 = {0.0};
{ [loop] for(int sde4 = {0}; (sde4 < (8 + min(_uuPass, 0))); (sde4++))
{
float sde5 = (float_ctor_int(sde4) * 0.785399973);
float sf9c = {0};
[branch] if (((sde4 % 2) == 0))
{
(sf9c = 30.0);
}
else
{
(sf9c = 54.0);
}
float sde6 = sf9c;
float2 sde7 = (sde2 + (sde6 * vec2_ctor(cos(sde5), sin(sde5))));
float2 sf9d = {0, 0};
[branch] if ((f_matAt(sde7) == 11))
{
(sf9d = sde7);
}
else
{
(sf9d = sde2);
}
(sde3 += f_lit(f_normalAt(sf9d)));
}
}
return (sde3 / 8.0);
}
float f_spot(in float2 sde9)
{
return exp((-dot(sde9, sde9)));
}
float f_patch_(in float2 sdeb)
{
return f_fall(1.22000003, 0.779999971, length(sdeb));
}
float3 f_planes(in float2 sded, inout float3 sdee, inout float sdef, inout float2 sdf0)
{
float3 sdf1 = {0.0, 0.0, 0.0};
(sdee = float3(0.0, 0.0, 0.0));
(sdef = 1.0);
float sdf2 = {0};
float sf9e = {0};
[branch] if ((_uuKey.x < 0.0))
{
(sf9e = -1.0);
}
else
{
(sf9e = 1.0);
}
float sdf3 = sf9e;
[branch] if ((_uuFaces < 0))
{
float4 sdf4 = _uuFace[0];
float sdf5 = _uuFace[1].x;
float2 sdf6 = (sded + (40.0 * (vec2_ctor(f_grain_uint((sded * 0.0109999999), 82), f_grain_uint((sded * 0.0109999999), 83)) - 0.5)));
float2 sdf7 = ((sdf6 - sdf4.xy) / sdf4.zw);
(sdf7.x *= sdf5);
float sdf8 = f_spot(((sdf7 - float2(1.10000002, 0.100000001)) / float2(0.340000004, 0.75)));
float sdf9 = f_spot(((sdf7 - float2(0.449999988, -1.45000005)) / float2(0.949999988, 0.419999987)));
float sdfa = f_spot(((sdf7 - float2(-0.550000012, -2.0)) / float2(0.600000024, 0.419999987)));
float sdfb = f_spot(((sdf7 - float2(0.0500000007, 1.5)) / float2(0.949999988, 0.360000014)));
float sdfc = f_spot(((sdf7 - float2(-0.449999988, 3.0)) / float2(1.0, 0.949999988)));
float sdfd = f_ramp_(1.29999995, 1.85000002, sdf7.x);
float sdfe = f_fall(-1.25, -1.95000005, sdf7.x);
(sdf0 = f_half_(lerp(f_dbl(f_unit_((vec2_ctor(((-sdf7.y) / sdf4.w), ((sdf7.x * sdf5) / sdf4.z)) + 9.99999975e-06))), f_dbl(f_unit_(vec2_ctor((-0.620000005 * sdf5), 1.0))), f_ramp_(1.04999995, 1.64999998, length((sdf7 * float2(1.0, 0.74000001)))))));
(sdee = vec3_ctor((((0.850000024 * sdf8) + (0.800000012 * sdfc)) + (0.449999988 * sdfb)), ((((0.850000024 * sdf9) + (0.600000024 * sdfb)) + (0.800000012 * sdfd)) + (0.449999988 * sdfe)), (sdfa + (0.349999994 * sdfc))));
(sdef = f_ramp_(0.899999976, 1.89999998, length(sdf7)));
return (((((((float3(-0.0450000018, 0.0260000005, 0.00400000019) * sdf8) + (float3(-0.0949999988, 0.0140000004, -0.0399999991) * sdf9)) + (float3(0.0299999993, 0.0, 0.0160000008) * sdfa)) + (float3(-0.0549999997, 0.0140000004, -0.0240000002) * sdfb)) + (float3(-0.0179999992, 0.0219999999, 0.00800000038) * sdfc)) + (float3(-0.0850000009, -0.00200000009, -0.0340000018) * sdfd)) + (float3(-0.0350000001, -0.0120000001, -0.00600000005) * sdfe));
}
{ [loop] for(int sdff = {0}; (sdff < _uuFaces); (sdff++))
{
float4 se00 = _uuFace[int_ctor(clamp(float_ctor_int((sdff * 3)), 0.0, 11.0))];
float4 se01 = _uuFace[int_ctor(clamp(float_ctor_int(((sdff * 3) + 1)), 0.0, 11.0))];
float4 se02 = _uuFace[int_ctor(clamp(float_ctor_int(((sdff * 3) + 2)), 0.0, 11.0))];
float2 se03 = (sded + ((0.100000001 * se00.z) * (vec2_ctor(f_grain_uint((sded * 0.0260000005), 82), f_grain_uint((sded * 0.0260000005), 83)) - 0.5)));
float2 se04 = ((se03 - se00.xy) / se00.zw);
bool sf9f = (abs(se04.x) > 1.39999998);
[branch] if ((!sf9f))
{
(sf9f = (abs(se04.y) > 1.89999998));
}
[branch] if (sf9f)
{
continue;
}
(sdf2 = se00.z);
(se04.x *= sdf3);
float2 sfa0 = {0, 0};
[branch] if ((sdf3 > 0.0))
{
(sfa0 = se01.zw);
}
else
{
(sfa0 = se01.xy);
}
float2 se05 = sfa0;
float2 sfa1 = {0, 0};
[branch] if ((sdf3 > 0.0))
{
(sfa1 = se01.xy);
}
else
{
(sfa1 = se01.zw);
}
float2 se06 = sfa1;
float se07 = (0.5 * (se01.y + se01.w));
float se08 = max((se02.y - se07), (0.349999994 * se00.w));
float se09 = ((se03.y - se07) / se08);
float se0a = (((se06.x - se00.x) * sdf3) / sdf2);
float se0b = (se00.y + se00.w);
float se0c = lerp(-0.200000003, max((se0a - 0.119999997), -0.379999995), f_ramp_(-0.899999976, -0.300000012, se04.y));
(se0c = lerp(se0c, -0.289999992, f_ramp_(0.349999994, 1.0, se09)));
(se0c = lerp(se0c, -0.0599999987, f_ramp_(1.04999995, 1.89999998, se09)));
float se0d = f_fall((se0c + 0.0500000007), (se0c - 0.0500000007), se04.x);
float se0e = ((1.0 - se0d) * f_fall((se0c + 0.270000011), (se0c + 0.100000001), se04.x));
float se0f = (se0d * f_ramp_(0.839999974, 0.970000029, length(se04)));
float se10 = f_patch_(((se04 - vec2_ctor(0.170000002, lerp(-0.949999988, ((se07 - se00.y) / se00.w), 0.360000014))) / float2(0.5, 0.25)));
float se11 = f_patch_((((se03 - se05) - vec2_ctor(((sdf3 * 0.100000001) * sdf2), (0.660000026 * se08))) / vec2_ctor((0.289999992 * sdf2), (0.330000013 * se08))));
float se12 = f_patch_((((se03 - se06) - vec2_ctor((((-sdf3) * 0.0799999982) * sdf2), (0.620000005 * se08))) / vec2_ctor((0.239999995 * sdf2), (0.319999993 * se08))));
float se13 = f_patch_((((se03 - se05) - vec2_ctor(((sdf3 * 0.129999995) * sdf2), (0.340000004 * se08))) / vec2_ctor((0.209999993 * sdf2), (0.0850000009 * se08))));
float se14 = f_patch_((((se03 - se05) + vec2_ctor(((sdf3 * 0.0299999993) * sdf2), (0.0700000003 * se08))) / vec2_ctor((0.230000004 * sdf2), (0.150000006 * se08))));
float se15 = f_patch_((((se03 - se06) + vec2_ctor((((-sdf3) * 0.0299999993) * sdf2), (0.0700000003 * se08))) / vec2_ctor((0.239999995 * sdf2), (0.170000002 * se08))));
float se16 = (((se03.y - se07) + (0.100000001 * se08)) / max(((se02.w - se07) + (0.100000001 * se08)), 1.0));
float se17 = lerp(0.0500000007, 0.155000001, clamp((se16 * se16), 0.0, 1.0));
float se18 = (((sded.x - lerp((0.5 * (se01.x + se01.z)), se02.z, clamp(se16, 0.0, 1.0))) * sdf3) / sdf2);
float se19 = (f_ramp_(0.0, 0.140000001, se16) * f_fall(1.13, 1.03999996, se16));
float se1a = ((se19 * f_ramp_(-0.00800000038, 0.0120000001, se18)) * f_fall(0.0799999982, 0.0560000017, se18));
float se1b = ((se19 * f_fall(0.00800000038, -0.00999999978, se18)) * f_ramp_(((-se17) - 0.0299999993), ((-se17) + 0.00499999989), se18));
float se1c = (((se19 * f_ramp_(0.0649999976, 0.0850000009, se18)) * f_fall((se17 + 0.0299999993), se17, se18)) * f_ramp_(0.449999988, 0.800000012, se16));
float se1d = f_patch_((((se03 - se02.zw) - vec2_ctor((((-sdf3) * 0.0500000007) * sdf2), (0.104999997 * se08))) / vec2_ctor((0.170000002 * sdf2), (0.0549999997 * se08))));
float se1e = f_patch_(((se03 - vec2_ctor(se02.x, lerp(se02.w, se02.y, 0.579999983))) / vec2_ctor((0.300000012 * sdf2), (0.129999995 * se08))));
float se1f = f_patch_((((se03 - se02.xy) - vec2_ctor(0.0, (0.239999995 * se08))) / vec2_ctor((0.200000003 * sdf2), (0.0549999997 * se08))));
float se20 = f_patch_(((se03 - vec2_ctor((se02.x + ((sdf3 * 0.0500000007) * sdf2)), lerp(se02.y, se0b, 0.620000005))) / vec2_ctor((0.270000011 * sdf2), (0.115000002 * se00.w))));
float se21 = (f_ramp_(0.860000014, 0.970000029, length(se04)) * f_ramp_(0.449999988, 0.75, se04.y));
float se22 = f_ramp_(0.970000029, 1.09000003, se04.y);
(sdf1 = float3(-0.0299999993, 0.00200000009, 0.00400000019));
(sdf1 = lerp(sdf1, float3(-0.0659999996, 0.0260000005, 0.0240000002), (0.75 * se0e)));
(sdf1 = lerp(sdf1, float3(-0.00999999978, 0.0, 0.0160000008), se10));
float3 sfa2 = {0, 0, 0};
[branch] if ((_uuMode == 2))
{
(sfa2 = float3(-0.0500000007, 0.0280000009, 0.0219999999));
}
else
{
(sfa2 = float3(-0.0599999987, 0.0399999991, 0.00999999978));
}
(sdf1 = lerp(sdf1, sfa2, (0.75 * se11)));
(sdf1 = lerp(sdf1, float3(0.00800000038, 0.0140000004, 0.0), se13));
(sdf1 = lerp(sdf1, float3(-0.061999999, -0.00600000005, -0.00200000009), (0.5 * se1e)));
(sdf1 = lerp(sdf1, float3(0.00999999978, 0.0120000001, 0.00400000019), se20));
float sfa3 = {0};
[branch] if ((_uuMode == 1))
{
(sfa3 = -0.0500000007);
}
else
{
float sfa4 = {0};
[branch] if ((_uuMode == 2))
{
(sfa4 = -0.00600000005);
}
else
{
(sfa4 = -0.0359999985);
}
(sfa3 = sfa4);
}
(sdf1 = lerp(sdf1, vec3_ctor(-0.125, 0.0179999992, sfa3), se0d));
float sfa5 = {0};
[branch] if ((_uuMode == 2))
{
(sfa5 = -0.00400000019);
}
else
{
(sfa5 = -0.0179999992);
}
(sdf1 = lerp(sdf1, vec3_ctor(-0.125, 0.0399999991, sfa5), ((0.75 * se0d) * se12)));
(sdf1 += (float3(0.0399999991, -0.0140000004, -0.00800000038) * se0f));
(sdf1 = lerp(sdf1, float3(-0.119999997, 0.0160000008, -0.0340000018), (0.75 * se14)));
(sdf1 = lerp(sdf1, float3(-0.189999998, 0.0120000001, -0.0599999987), (0.800000012 * se15)));
(sdf1 = lerp(sdf1, float3(0.0120000001, 0.00800000038, 0.0160000008), se1a));
(sdf1 = lerp(sdf1, float3(-0.165000007, 0.0179999992, -0.0500000007), se1b));
(sdf1 = lerp(sdf1, float3(-0.0799999982, 0.0560000017, 0.0260000005), (0.800000012 * se1c)));
(sdf1 = lerp(sdf1, float3(-0.200000003, 0.0260000005, -0.0399999991), (0.899999976 * se1d)));
(sdf1 = lerp(sdf1, float3(-0.115000002, 0.0199999996, -0.0179999992), (0.800000012 * se1f)));
(sdf1 = lerp(sdf1, float3(-0.109999999, 0.0179999992, -0.0299999993), (0.800000012 * se21)));
float sfa6 = {0};
[branch] if ((_uuMode == 2))
{
(sfa6 = 0.00600000005);
}
else
{
(sfa6 = -0.00999999978);
}
(sdf1 = lerp(sdf1, vec3_ctor(-0.0850000009, 0.0260000005, sfa6), se22));
float2 se23 = f_unit_((vec2_ctor(((-se04.y) / se00.w), ((se04.x * sdf3) / se00.z)) + 9.99999975e-06));
float2 se24 = ((se03 - se05) - vec2_ctor((((-sdf3) * 0.100000001) * sdf2), (0.400000006 * se08)));
(sdf0 = f_dbl(f_unit_(vec2_ctor((0.620000005 * sdf3), 1.0))));
(sdf0 = lerp(sdf0, f_dbl(f_unit_((vec2_ctor((-se24.y), se24.x) + 9.99999975e-05))), clamp((se11 + se13), 0.0, 1.0)));
(sdf0 = lerp(sdf0, f_dbl(f_unit_(vec2_ctor(1.0, ((0.449999988 * se04.x) * sdf3)))), max(f_fall(-0.300000012, -0.550000012, se09), max(se14, se15))));
(sdf0 = lerp(sdf0, f_dbl(vec2_ctor((0.100000001 * sdf3), 1.0)), max(se1a, se1b)));
(sdf0 = lerp(sdf0, f_dbl(f_unit_(vec2_ctor(1.0, ((-0.349999994 * se04.x) * sdf3)))), max(max(se20, se1e), max(se1f, se1d))));
(sdf0 = f_half_(lerp(sdf0, f_dbl(se23), max(((0.850000024 * se0d) * (1.0 - max(se15, se1b))), f_ramp_(0.699999988, 0.949999988, length(se04))))));
(sdee = vec3_ctor(clamp((((se11 + (0.699999988 * se0e)) + se1c) + (0.5 * se12)), 0.0, 1.0), clamp((((((se0d + (0.699999988 * max(se14, se15))) + se1b) + se1d) + se21) + se22), 0.0, 1.0), clamp((((se10 + se13) + se1a) + (0.600000024 * se20)), 0.0, 1.0)));
(sdef = f_ramp_(0.159999996, 0.460000008, (min(min(distance(se03, se05), distance(se03, se06)), min(distance(se03, se02.zw), (1.14999998 * distance(se03, se02.xy)))) / sdf2)));
break;
}
}
return sdf1;
}
void f_flesh__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 se26, in _sField_0 se27, in float4 se28, in float4 se29, in float4 se2a)
{
bool se2b = (_uuFaces < 0);
float sfa7 = {0};
[branch] if (se2b)
{
(sfa7 = 2.29999995);
}
else
{
(sfa7 = f_brushFor_float4(f_headAt(se27._up)));
}
float se2c = sfa7;
bool sfa8 = (_uuPass == 4);
[branch] if ((!sfa8))
{
float sfa9 = {0};
[branch] if ((_uuPass == 5))
{
(sfa9 = 1.0);
}
else
{
float sfaa = {0};
[branch] if ((_uuPass == 1))
{
(sfaa = (0.699999988 / (se2c * se2c)));
}
else
{
float sfab = {0};
[branch] if ((_uuPass == 2))
{
(sfab = 0.0949999988);
}
else
{
(sfab = 0.0599999987);
}
(sfaa = (sfab / (se2c * se2c)));
}
(sfa9 = sfaa);
}
(sfa8 = (se2a.z > sfa9));
}
[branch] if (sfa8)
{
(se26._ualpha = 0.0);
return;
}
float3 se2d = {0, 0, 0};
float2 se2e = se27._udir;
float se2f = {0};
float sfac = {0};
[branch] if (se2b)
{
(sfac = 0.100000001);
}
else
{
(sfac = f_broadLight(se27._up));
}
float se30 = sfac;
float3 se31 = f_planes(se27._up, se2d, se2f, se2e);
float3 sfad = {0, 0, 0};
[branch] if ((_uuMode == 1))
{
(sfad = float3(1.04999995, 0.720000029, 0.720000029));
}
else
{
float3 sfae = {0, 0, 0};
bool sfaf = (_uuMode == 2);
[branch] if ((!sfaf))
{
(sfaf = (_uuNight > 0.5));
}
[branch] if (sfaf)
{
(sfae = float3(1.29999995, 1.0, 1.0));
}
else
{
(sfae = float3(1.0, 1.0, 1.0));
}
(sfad = sfae);
}
(se31 *= sfad);
float se32 = (f_ramp_(0.0, 0.0199999996, se27._ulab.y) * f_ramp_(0.0, 0.0299999993, se27._ulab.z));
float2 sfb0 = {0, 0};
[branch] if (se2b)
{
(sfb0 = float2(0.920000017, 0.839999974));
}
else
{
(sfb0 = float2(0.660000026, 0.899999976));
}
float3 se33 = (vec3_ctor(((se27._ulab.x - 0.0199999996) + (0.0599999987 * clamp((se30 * 1.39999998), -0.5, 0.349999994))), (se27._ulab.yz * lerp(float2(0.899999976, 0.899999976), sfb0, se32))) + se31);
[branch] if ((!se2b))
{
float2 se34 = f_unit_(((se27._up - f_headAt(se27._up).xy) + 9.99999975e-05));
[branch] if ((f_matAt((se27._up + ((se34 * 13.0) * se2c))) == 7))
{
float sfb1 = {0};
[branch] if ((_uuMode == 1))
{
(sfb1 = 0.699999988);
}
else
{
(sfb1 = 1.0);
}
(se33 += ((float3(-0.104999997, 0.0120000001, -0.0340000018) * sfb1) * lerp(0.100000001, 1.0, se2f)));
(se2d.y = max(se2d.y, 0.800000012));
(se2d.z = 0.0);
}
}
float sfb2 = {0};
[branch] if (se2b)
{
(sfb2 = 0.5);
}
else
{
(sfb2 = 0.25999999);
}
float sfb3 = {0};
[branch] if (se2b)
{
(sfb3 = 0.00600000005);
}
else
{
(sfb3 = 0.0120000001);
}
float se35 = (atan_emu(se2e.y, se2e.x) + (sfb2 * f_even(f_grain_uint((se27._up * sfb3), 85))));
(se26._uang = (se35 + (f_even(se2a.x) * 0.25999999)));
float sfb4 = {0};
[branch] if ((f_grain_uint((se27._up * 0.00999999978), 86) < 0.5))
{
(sfb4 = -1.0);
}
else
{
(sfb4 = 1.0);
}
(se26._ubend = (sfb4 * lerp(0.0, 0.449999988, se2a.y)));
[branch] if ((_uuPass == 5))
{
(se33.x -= 0.0120000001);
(se33 = f_broken_float4(se33, float3(0.0399999991, 0.0140000004, 0.200000003), se29));
(se26._ulen = (47.0 * max(se2c, 0.899999976)));
(se26._uwid = ((27.0 * max(se2c, 1.0)) * lerp(0.850000024, 1.0, se2f)));
(se26._ulab = se33);
(se26._ulab2 = (se33 + float3(0.0299999993, 0.0, 0.0)));
(se26._ubrush = f_pick(float2(0.0, 4.0), se29.w));
(se26._udry = 0.100000001);
(se26._uheight = 0.300000012);
(sc91 = 11.0);
(sc92 = 7.0);
return;
}
float se36 = lerp(0.419999987, 1.0, se2f);
float se37 = min(se2d.y, 1.0);
[branch] if ((_uuPass == 1))
{
[branch] if ((se2a.z > (0.209999993 / (((se36 * se2c) * se2c) * lerp(0.75, 1.0, se2f)))))
{
(se26._ualpha = 0.0);
return;
}
float3 sfb5 = {0, 0, 0};
[branch] if ((se37 > 0.5))
{
float3 sfb6 = {0, 0, 0};
[branch] if ((se29.x < 0.400000006))
{
(sfb6 = (_uuTubes[17] + float3(0.0599999987, 0.0120000001, 0.0179999992)));
}
else
{
float3 sfb7 = {0, 0, 0};
[branch] if ((se29.x < 0.75))
{
(sfb7 = float3(0.560000002, 0.0659999996, -0.00400000019));
}
else
{
(sfb7 = float3(0.600000024, -0.0140000004, 0.0179999992));
}
(sfb6 = sfb7);
}
(sfb5 = sfb6);
}
else
{
float3 sfb8 = {0, 0, 0};
[branch] if ((se29.x < 0.400000006))
{
(sfb8 = (_uuTubes[2] - float3(0.0299999993, 0.0, 0.0)));
}
else
{
float3 sfb9 = {0, 0, 0};
[branch] if ((se29.x < 0.720000029))
{
(sfb9 = float3(0.764999986, 0.0359999985, 0.0920000002));
}
else
{
(sfb9 = float3(0.714999974, 0.0780000016, 0.0359999985));
}
(sfb8 = sfb9);
}
(sfb5 = sfb8);
}
float3 se38 = sfb5;
(se33 = f_broken_float4(se33, float3(0.0500000007, 0.0199999996, 0.25999999), se29));
[branch] if ((se29.w < 0.419999987))
{
float sfba = {0};
[branch] if ((se37 > 0.5))
{
(sfba = 0.5);
}
else
{
(sfba = 1.0);
}
float sfbb = {0};
[branch] if ((se37 > 0.5))
{
(sfbb = 0.449999988);
}
else
{
(sfbb = 0.649999976);
}
(se33 = vec3_ctor((se33.x + ((0.400000006 * (se38.x - se33.x)) * sfba)), lerp(se33.yz, se38.yz, ((lerp(0.300000012, 0.620000005, se29.y) * lerp(0.400000006, 1.0, se32)) * sfbb))));
}
(se26._ulen = ((lerp(38.0, 82.0, se28.z) * se2c) * se36));
(se26._uwid = ((lerp(9.5, 17.0, se28.w) * se2c) * lerp(0.620000005, 1.0, se2f)));
float2 sfbc = {0, 0};
[branch] if ((se2a.w < 0.720000029))
{
(sfbc = float2(0.0, 4.0));
}
else
{
float2 sfbd = {0, 0};
[branch] if ((se2a.w < 0.879999995))
{
(sfbd = float2(4.0, 3.0));
}
else
{
(sfbd = float2(7.0, 3.0));
}
(sfbc = sfbd);
}
(se26._ubrush = f_pick(sfbc, ((se2a.w * 7.30000019) - floor((se2a.w * 7.30000019)))));
(se26._udry = 0.340000004);
(se26._uheight = 0.850000024);
(se26._ulab2 = (se33 + float3(0.0450000018, 0.00400000019, 0.00999999978)));
}
else
{
float se39 = (((0.699999988 * min(se2d.x, 1.0)) * se32) * (1.0 - se37));
float3 sfbe = {0, 0, 0};
[branch] if ((se37 > 0.5))
{
float3 sfbf = {0, 0, 0};
[branch] if ((se29.x < 0.5))
{
(sfbf = (lerp(se33, _uuTubes[17], 0.550000012) + vec3_ctor((0.0500000007 * f_even(se29.z)), 0.0, 0.0)));
}
else
{
(sfbf = lerp(se33, float3(0.660000026, -0.00999999978, 0.0140000004), 0.449999988));
}
(sfbe = sfbf);
}
else
{
float3 sfc0 = {0, 0, 0};
[branch] if ((se29.x < (0.550000012 + (0.400000006 * se2d.z))))
{
(sfc0 = (lerp(se33, _uuTubes[2], 0.5) + float3(0.0199999996, 0.0, 0.0)));
}
else
{
(sfc0 = lerp(se33, float3(0.75999999, 0.0299999993, 0.0960000008), 0.550000012));
}
(sfbe = sfc0);
}
float3 se3a = sfbe;
float3 sfc1 = {0, 0, 0};
[branch] if ((se29.w < se39))
{
(sfc1 = lerp(se33, float3(0.639999986, 0.112000003, 0.0560000017), lerp(0.300000012, 0.620000005, se29.y)));
}
else
{
(sfc1 = se3a);
}
(se33 = sfc1);
float sfc2 = {0};
[branch] if ((_uuMode == 1))
{
(sfc2 = 0.75);
}
else
{
(sfc2 = 1.0);
}
(se33.yz *= sfc2);
(se26._ulen = ((lerp(26.0, 60.0, se28.z) * se2c) * se36));
(se26._uwid = ((lerp(4.19999981, 8.19999981, se28.w) * se2c) * lerp(0.699999988, 1.0, se2f)));
(se26._uang = (se35 + (f_even(se2a.x) * 0.140000001)));
float2 sfc3 = {0, 0};
[branch] if ((se29.z < 0.449999988))
{
(sfc3 = float2(7.0, 3.0));
}
else
{
float2 sfc4 = {0, 0};
[branch] if ((se29.z < 0.75))
{
(sfc4 = float2(4.0, 3.0));
}
else
{
(sfc4 = float2(0.0, 4.0));
}
(sfc3 = sfc4);
}
(se26._ubrush = f_pick(sfc3, se2a.w));
(se26._ualpha = 0.899999976);
(se26._udry = 0.550000012);
(se26._uheight = 1.0);
(se26._ulab2 = (se33 + float3(0.0350000001, 0.0, 0.00800000038)));
}
(sc91 = 8.0);
(se26._ulab = se33);
float sfc5 = {0};
[branch] if ((se2a.y < 0.5))
{
(sfc5 = 1.0);
}
else
{
(sfc5 = 5.0);
}
(sc92 = sfc5);
}
void f_fur__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 se3c, in _sField_0 se3d, in float4 se3e, in float4 se3f, in float4 se40)
{
bool sfc6 = (_uuPass == 4);
[branch] if ((!sfc6))
{
float sfc7 = {0};
[branch] if ((_uuPass == 5))
{
(sfc7 = 1.0);
}
else
{
float sfc8 = {0};
[branch] if ((_uuPass == 1))
{
(sfc8 = 0.460000008);
}
else
{
float sfc9 = {0};
[branch] if ((_uuPass == 2))
{
(sfc9 = 0.200000003);
}
else
{
(sfc9 = 0.119999997);
}
(sfc8 = sfc9);
}
(sfc7 = sfc8);
}
(sfc6 = (se40.z > sfc7));
}
[branch] if (sfc6)
{
(se3c._ualpha = 0.0);
return;
}
float se41 = f_lit(se3d._un);
float se42 = (f_grain_uint((se3d._up * 0.0199999996), 49) - 0.5);
float se43 = f_ramp_(0.620000005, 0.879999995, se3d._udetail);
float se44 = se3f.w;
float2 se45 = (vec2_ctor((-se3d._udir.y), se3d._udir.x) * 24.0);
bool sfca = (f_partAt((se3d._up + se45)) != se3d._upart);
[branch] if ((!sfca))
{
(sfca = (f_partAt((se3d._up - se45)) != se3d._upart));
}
[branch] if (sfca)
{
(se43 = max(se43, 0.449999988));
}
float3 se46 = f_shine(se3d._ulab, (se41 + (0.349999994 * se42)), 1.10000002);
(se46.x += ((0.129999995 * clamp(se41, -0.649999976, 0.400000006)) + (0.0399999991 * se42)));
(se46 = lerp(se46, _uuTubes[17], (0.140000001 * f_fall(0.0, -0.5, se41))));
(se46 = lerp(se46, _uuTubes[2], (0.200000003 * f_ramp_(0.0500000007, 0.400000006, se41))));
(se3c._uang = ((atan_emu(se3d._udir.y, se3d._udir.x) + (0.550000012 * f_even(f_grain_uint((se3d._up * 0.0120000001), 48)))) + (f_even(se40.x) * 0.119999997)));
float sfcb = {0};
[branch] if (((f_grain_uint((se3d._up * 0.0130000003), 46) + (0.0799999982 * f_even(se40.y))) < 0.5))
{
(sfcb = -1.0);
}
else
{
(sfcb = 1.0);
}
(se3c._ubend = (sfcb * lerp(0.349999994, 1.14999998, se3e.y)));
[branch] if ((_uuPass == 5))
{
(se46.x -= 0.0350000001);
(se46 = f_broken_float4(se46, float3(0.0350000001, 0.0140000004, 0.219999999), se3f));
(se3c._ulen = (46.0 * lerp(1.0, 0.620000005, se43)));
(se3c._uwid = (25.0 * lerp(1.0, 0.620000005, se43)));
(se3c._ulab = se46);
(se3c._ulab2 = (se46 + float3(0.0299999993, 0.0, 0.00600000005)));
(se3c._ubrush = f_pick(float2(0.0, 4.0), se3f.w));
(se3c._udry = 0.150000006);
(se3c._uheight = 0.300000012);
(sc92 = 5.0);
return;
}
float se47 = f_fall(0.0500000007, -0.349999994, se41);
float3 se48 = (lerp(se46, _uuTubes[17], 0.200000003) + float3(-0.129999995, 0.00600000005, 0.0));
float3 sfcc = {0, 0, 0};
[branch] if ((se44 < (0.0500000007 + (0.100000001 * se47))))
{
(sfcc = se48);
}
else
{
float3 sfcd = {0, 0, 0};
[branch] if ((se44 < 0.170000002))
{
(sfcd = lerp(se46, (_uuTubes[17] + float3(0.159999996, 0.0, 0.0)), 0.25999999));
}
else
{
float3 sfce = {0, 0, 0};
[branch] if ((se44 < 0.230000004))
{
(sfce = lerp(se46, _uuTubes[21], 0.300000012));
}
else
{
float3 sfcf = {0, 0, 0};
[branch] if ((se44 < 0.330000013))
{
(sfcf = lerp(se46, _uuTubes[16], 0.239999995));
}
else
{
float3 sfd0 = {0, 0, 0};
[branch] if ((se44 < (0.330000013 + (0.280000001 * (1.0 - se47)))))
{
(sfd0 = (lerp(se46, _uuTubes[2], 0.280000001) + float3(0.0199999996, 0.0, 0.00400000019)));
}
else
{
(sfd0 = se46);
}
(sfcf = sfd0);
}
(sfce = sfcf);
}
(sfcd = sfce);
}
(sfcc = sfcd);
}
(se46 = sfcc);
(se46 = f_broken_float4(se46, float3(0.0340000018, 0.0130000003, 0.200000003), se3f));
[branch] if ((_uuPass > 1))
{
(se46.x += (0.0199999996 + (0.0500000007 * max(se41, 0.0))));
}
(se3c._ulen = (lerp(34.0, 78.0, se3e.z) * lerp(1.0, 0.5, se43)));
float sfd1 = {0};
[branch] if ((_uuPass > 1))
{
(sfd1 = 0.620000005);
}
else
{
(sfd1 = 1.0);
}
(se3c._uwid = ((lerp(6.0, 11.0, se3e.w) * lerp(1.0, 0.620000005, se43)) * sfd1));
float2 sfd2 = {0, 0};
[branch] if ((_uuPass == 3))
{
(sfd2 = float2(4.0, 3.0));
}
else
{
float2 sfd3 = {0, 0};
[branch] if ((se3f.x < 0.699999988))
{
(sfd3 = float2(7.0, 3.0));
}
else
{
(sfd3 = float2(0.0, 4.0));
}
(sfd2 = sfd3);
}
(se3c._ubrush = f_pick(sfd2, se40.w));
float sfd4 = {0};
[branch] if ((_uuPass == 3))
{
(sfd4 = 0.75);
}
else
{
(sfd4 = 0.419999987);
}
(se3c._udry = sfd4);
(se3c._uheight = 0.949999988);
(se3c._ulab = se46);
(se3c._ulab2 = (se46 + float3(0.0350000001, 0.0, 0.00800000038)));
float sfd5 = {0};
[branch] if ((se40.y < 0.400000006))
{
(sfd5 = 4.0);
}
else
{
(sfd5 = 13.0);
}
(sc92 = sfd5);
}
float f_sway(in float2 se4a)
{
return (((4.5 * f_ramp_(60.0, 640.0, se4a.y)) * f_ramp_(0.0, 70.0, se4a.x)) * sin((((_uuTime * 0.419999987) + (se4a.x * 0.0120000001)) - (se4a.y * 0.00449999981))));
}
void f_things__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 se4c, in _sField_0 se4d, in float4 se4e, in float4 se4f, in float4 se50)
{
bool sfd6 = (se4d._umat == 13);
[branch] if (sfd6)
{
(sfd6 = (se4d._uglow > 0.0299999993));
}
[branch] if (sfd6)
{
f_fur__sTouch_0__sField_0_float4_float4_float4(se4c, se4d, se4e, se4f, se50);
return;
}
bool sfd8 = (se4d._umat == 11);
[branch] if (sfd8)
{
(sfd8 = (_uuFaces != 0));
}
bool sfd7 = sfd8;
[branch] if (sfd7)
{
(sfd7 = (se4d._udetail < 0.75));
}
[branch] if (sfd7)
{
f_flesh__sTouch_0__sField_0_float4_float4_float4(se4c, se4d, se4e, se4f, se50);
return;
}
float sfd9 = {0};
[branch] if ((se4d._umat == 11))
{
(sfd9 = f_broadLight(se4d._up));
}
else
{
(sfd9 = f_lit(se4d._un));
}
float se51 = sfd9;
float se52 = atan_emu(se4d._udir.y, se4d._udir.x);
float se53 = f_ramp_(0.449999988, 0.949999988, se4d._udetail);
float3 se54 = f_shine(se4d._ulab, se51, 1.0);
float3 se55 = {0.0649999976, 0.0179999992, 0.200000003};
float2 se56 = {26.0, 7.5};
float se57 = {0.219999999};
[branch] if ((se4d._umat == 9))
{
(se56 = float2(36.0, 11.0));
(se52 = (-0.300000012 + (0.5 * f_even(f_grain_uint((se4d._up * 0.0120000001), 37)))));
(se55 = float3(0.0579999983, 0.0299999993, 0.419999987));
(se57 = 0.340000004);
float se58 = f_grain_uint(((se4d._up * 0.0219999999) + 3.0), 38);
float sfda = {0};
[branch] if ((_uuMode == 1))
{
(sfda = 0.200000003);
}
else
{
(sfda = 1.0);
}
float se59 = sfda;
(se54 = lerp(se54, (_uuTubes[17] + float3(0.170000002, 0.0120000001, -0.0120000001)), ((0.5 * se59) * f_ramp_(0.519999981, 0.699999988, se58))));
(se54 = lerp(se54, _uuTubes[2], ((0.400000006 * se59) * f_fall(0.439999998, 0.25999999, se58))));
bool sfdb = (_uuPass != 5);
[branch] if (sfdb)
{
(sfdb = (se4f.w > 0.839999974));
}
[branch] if (sfdb)
{
float3 sfdc = {0, 0, 0};
[branch] if ((se50.z < 0.400000006))
{
(sfdc = _uuTubes[14]);
}
else
{
float3 sfdd = {0, 0, 0};
[branch] if ((se50.z < 0.699999988))
{
(sfdd = _uuTubes[1]);
}
else
{
(sfdd = (_uuTubes[12] + float3(0.0599999987, 0.0, 0.0)));
}
(sfdc = sfdd);
}
(se54 = lerp(se54, sfdc, (0.479999989 * se59)));
}
}
[branch] if ((se4d._umat == 8))
{
float2 sfde = {0, 0};
[branch] if ((se4d._ubulge < 0.0500000007))
{
(sfde = float2(20.0, 6.5));
}
else
{
(sfde = float2(26.0, 8.0));
}
(se56 = sfde);
(se55 = float3(0.0500000007, 0.0140000004, 0.239999995));
(se57 = 0.400000006);
[branch] if ((se4d._ubulge < 0.0500000007))
{
(se52 = -0.550000012);
}
}
[branch] if ((se4d._umat == 11))
{
(se56 = float2(27.0, 10.0));
(se55 = float3(0.0299999993, 0.0179999992, 0.219999999));
(se57 = 0.300000012);
float se5a = f_grain_uint((se4d._up * 0.0140000004), 39);
float se5b = (f_ramp_(-0.0500000007, 0.219999999, se51) * (1.0 - se53));
float se5c = (f_fall(-0.100000001, -0.449999988, se51) * (1.0 - se53));
(se54 = f_hueShift(se54, (0.239999995 * se5b), (1.0 + (0.200000003 * se5b))));
(se54 = lerp(se54, (_uuTubes[21] + float3(0.140000001, 0.0, 0.0)), ((0.200000003 * f_ramp_(0.519999981, 0.75, se5a)) * (1.0 - se53))));
float3 sfdf = {0, 0, 0};
[branch] if ((f_grain_uint((se4d._up * 0.0299999993), 40) < 0.550000012))
{
(sfdf = (_uuTubes[17] + float3(0.200000003, 0.0149999997, 0.0)));
}
else
{
(sfdf = (_uuTubes[11] + float3(0.100000001, 0.0, 0.0)));
}
(se54 = lerp(se54, sfdf, (0.25999999 * se5c)));
}
[branch] if ((se4d._umat == 12))
{
(se56 = float2(40.0, 10.0));
(se55 = float3(0.0549999997, 0.0219999999, 0.300000012));
float se5d = f_fall(0.0, -0.400000006, se51);
float se5e = f_ramp_(0.0199999996, 0.239999995, se51);
(se54 = lerp(se54, (_uuTubes[17] + float3(0.0199999996, 0.0140000004, 0.0)), (0.360000014 * se5d)));
(se54 = lerp(se54, _uuTubes[2], ((0.419999987 * se5e) * f_ramp_(0.25, 0.600000024, f_grain_uint((se4d._up * 0.0450000018), 54)))));
bool sfe0 = (_uuPass != 5);
[branch] if (sfe0)
{
(sfe0 = (se4f.w > 0.899999976));
}
[branch] if (sfe0)
{
(se54 = lerp(se54, _uuTubes[14], 0.360000014));
}
}
bool sfe3 = (se4d._umat == 12);
[branch] if (sfe3)
{
(sfe3 = (_uuFaces > 0));
}
bool sfe2 = sfe3;
[branch] if (sfe2)
{
(sfe2 = (se4d._uglow < 0.00999999978));
}
bool sfe1 = sfe2;
[branch] if (sfe1)
{
(sfe1 = (se4d._up.y > f_headAt(se4d._up).y));
}
[branch] if (sfe1)
{
float4 se5f = f_headAt(se4d._up);
(se56 = (float2(104.0, 27.0) * clamp((se5f.z / 130.0), 0.800000012, 1.29999995)));
(se55.x = 0.0419999994);
(se52 = ((1.57079995 - (0.5 * clamp(((se4d._up.x - se5f.x) / (2.0 * se5f.z)), -1.0, 1.0))) + (0.5 * f_even(f_grain_uint((se4d._up * 0.00700000022), 88)))));
(se57 = 0.100000001);
bool sfe5 = (_uuPass == 1);
[branch] if (sfe5)
{
(sfe5 = (se50.z > lerp(0.280000001, 0.600000024, f_ramp_(720.0, 800.0, se4d._up.y))));
}
bool sfe4 = sfe5;
[branch] if ((!sfe4))
{
bool sfe6 = (_uuPass > 1);
[branch] if (sfe6)
{
(sfe6 = (se50.z > 0.0700000003));
}
(sfe4 = sfe6);
}
[branch] if (sfe4)
{
(se4c._ualpha = 0.0);
return;
}
}
bool sfe9 = (se4d._umat == 12);
[branch] if (sfe9)
{
(sfe9 = (_uuFaces == 0));
}
bool sfe8 = sfe9;
[branch] if (sfe8)
{
(sfe8 = (se4d._udetail < 0.219999999));
}
bool sfe7 = sfe8;
[branch] if (sfe7)
{
(sfe7 = (se4d._uglow < 0.00999999978));
}
[branch] if (sfe7)
{
(se56 = float2(84.0, 22.0));
(se55.x = 0.0419999994);
(se52 = (1.57079995 + (0.550000012 * f_even(f_grain_uint((se4d._up * 0.00700000022), 88)))));
(se57 = 0.100000001);
bool sfea = (_uuPass > 1);
[branch] if (sfea)
{
(sfea = (se50.z > 0.0900000036));
}
[branch] if (sfea)
{
(se4c._ualpha = 0.0);
return;
}
}
bool sfeb = (se4d._umat == 13);
[branch] if ((!sfeb))
{
(sfeb = (se4d._umat == 14));
}
[branch] if (sfeb)
{
float se60 = (-0.75 + (1.89999998 * f_even(f_grain_uint(((se4d._up * 0.00850000046) + 9.0), 58))));
float2 se61 = lerp(f_dbl(vec2_ctor(cos(se60), sin(se60))), f_dbl(se4d._udir), ((f_ramp_(0.419999987, 0.579999983, se4d._udetail) * 0.920000017) + 0.0799999982));
(se61 = f_half_(se61));
(se52 = atan_emu(se61.y, se61.x));
}
bool sfed = (se4d._umat == 13);
[branch] if ((!sfed))
{
(sfed = (se4d._umat == 14));
}
bool sfec = sfed;
[branch] if (sfec)
{
(sfec = (se4d._udetail < 0.5));
}
bool se62 = sfec;
[branch] if ((se4d._umat == 13))
{
float2 sfee = {0, 0};
[branch] if (se62)
{
(sfee = float2(31.0, 12.5));
}
else
{
(sfee = lerp(float2(44.0, 13.0), float2(24.0, 8.0), f_ramp_(0.620000005, 0.819999993, se4d._udetail)));
}
(se56 = sfee);
float3 sfef = {0, 0, 0};
[branch] if (se62)
{
(sfef = float3(0.061999999, 0.0280000009, 0.379999995));
}
else
{
(sfef = float3(0.075000003, 0.0219999999, 0.25999999));
}
(se55 = sfef);
float sff0 = {0};
[branch] if (se62)
{
(sff0 = 0.419999987);
}
else
{
(sff0 = 0.449999988);
}
(se57 = sff0);
bool sff1 = se62;
[branch] if (sff1)
{
(sff1 = (_uuPass != 5));
}
[branch] if (sff1)
{
float se63 = ((se50.x * 0.5) + (0.5 * se4f.w));
float sff2 = {0};
bool sff3 = (_uuMode == 1);
[branch] if (sff3)
{
(sff3 = (se4d._uglow > 0.00999999978));
}
[branch] if (sff3)
{
(sff2 = 0.0500000007);
}
else
{
float sff4 = {0};
bool sff5 = (_uuMode == 2);
[branch] if (sff5)
{
(sff5 = (se4d._uglow > 0.0199999996));
}
[branch] if (sff5)
{
(sff4 = 0.239999995);
}
else
{
(sff4 = 0.430000007);
}
(sff2 = sff4);
}
float se64 = sff2;
bool sff6 = (se51 > 0.0);
[branch] if (sff6)
{
(sff6 = (se63 < 0.200000003));
}
[branch] if (sff6)
{
(se54 = lerp(se54, _uuTubes[2], se64));
}
else
{
bool sff7 = (se51 < 0.0199999996);
[branch] if (sff7)
{
(sff7 = (se63 > 0.800000012));
}
[branch] if (sff7)
{
float3 sff8 = {0, 0, 0};
[branch] if ((se50.w < 0.600000024))
{
(sff8 = _uuTubes[17]);
}
else
{
(sff8 = _uuTubes[10]);
}
(se54 = lerp(se54, sff8, se64));
}
else
{
bool sff9 = (se63 > 0.469999999);
[branch] if (sff9)
{
(sff9 = (se63 < 0.529999971));
}
[branch] if (sff9)
{
(se54 = lerp(se54, _uuTubes[11], (0.699999988 * se64)));
}
}
}
}
}
bool sffa = (se4d._umat == 13);
[branch] if (sffa)
{
(sffa = (se4d._uglow > 0.00999999978));
}
bool se65 = sffa;
float se66 = clamp(((0.449999988 - se4d._udetail) / 0.25), 0.0, 1.0);
float sffb = {0};
[branch] if (se65)
{
(sffb = length(se4d._un.xy));
}
else
{
(sffb = 0.0);
}
float se67 = sffb;
bool se68 = {false};
bool sffc = se65;
[branch] if (sffc)
{
(sffc = (_uuMode == 1));
}
bool se69 = sffc;
[branch] if (se65)
{
float sffd = {0};
[branch] if ((se67 > (0.200000003 + (0.200000003 * se50.w))))
{
(sffd = atan_emu(se4d._un.x, (-se4d._un.y)));
}
else
{
(sffd = (-0.620000005 + (0.159999996 * f_even(se4e.w))));
}
(se52 = sffd);
(se56 = lerp(float2(34.0, 12.0), float2(98.0, 27.0), se66));
float3 sffe = {0, 0, 0};
[branch] if ((_uuMode == 1))
{
(sffe = float3(0.00999999978, 0.00700000022, 0.100000001));
}
else
{
(sffe = float3(0.0399999991, 0.0199999996, 0.300000012));
}
(se55 = sffe);
(se57 = 0.100000001);
float sfff = {0};
[branch] if ((_uuPass == 1))
{
(sfff = lerp(0.800000012, 0.340000004, se66));
}
else
{
float s1000 = {0};
[branch] if ((_uuPass == 2))
{
(s1000 = lerp(0.200000003, 0.0700000003, se66));
}
else
{
float s1001 = {0};
[branch] if ((_uuPass == 3))
{
(s1001 = 0.0500000007);
}
else
{
(s1001 = 0.0);
}
(s1000 = s1001);
}
(sfff = s1000);
}
(se68 = (se50.z > sfff));
}
bool s1003 = (se4d._umat == 5);
[branch] if ((!s1003))
{
(s1003 = (se4d._umat == 6));
}
bool s1002 = s1003;
[branch] if ((!s1002))
{
(s1002 = (se4d._umat == 10));
}
[branch] if (s1002)
{
(se56 = float2(38.0, 10.0));
float s1004 = {0};
[branch] if ((se4d._umat == 10))
{
(s1004 = se52);
}
else
{
(s1004 = 0.0299999993);
}
(se52 = s1004);
}
bool s1006 = (se4d._umat == 10);
[branch] if (s1006)
{
(s1006 = (se4d._uglow > 0.00999999978));
}
bool s1005 = s1006;
[branch] if (s1005)
{
(s1005 = (se4d._uglow < 0.0299999993));
}
bool se6a = s1005;
[branch] if (se6a)
{
(se56 = float2(74.0, 13.0));
float3 s1007 = {0, 0, 0};
[branch] if ((_uuPlace == 4))
{
(s1007 = float3(0.0299999993, 0.0140000004, 0.140000001));
}
else
{
(s1007 = float3(0.0450000018, 0.0199999996, 0.25999999));
}
(se55 = s1007);
(se57 = 0.0599999987);
float s1008 = {0};
[branch] if ((_uuPass == 1))
{
(s1008 = 0.620000005);
}
else
{
float s1009 = {0};
bool s100a = (_uuPass == 2);
[branch] if ((!s100a))
{
(s100a = (_uuPass == 3));
}
[branch] if (s100a)
{
(s1009 = 0.200000003);
}
else
{
(s1009 = 1.0);
}
(s1008 = s1009);
}
(se68 = (se50.z > s1008));
[branch] if ((_uuPass != 5))
{
float s100b = {0};
[branch] if ((_uuPlace == 4))
{
(s100b = 0.349999994);
}
else
{
(s100b = 1.0);
}
float se6b = s100b;
[branch] if ((se4f.w > 0.75999999))
{
(se54 = lerp(se54, _uuTubes[2], (0.340000004 * se6b)));
}
else
{
[branch] if ((se4f.w < 0.129999995))
{
(se54 = lerp(se54, _uuTubes[17], (0.400000006 * se6b)));
}
}
}
}
bool s100f = (se4d._umat == 10);
[branch] if (s100f)
{
(s100f = (!se6a));
}
bool s100e = s100f;
[branch] if (s100e)
{
(s100e = (_uuPlace != 4));
}
bool s100d = s100e;
[branch] if (s100d)
{
(s100d = (se4d._ubulge < 0.300000012));
}
bool s100c = s100d;
[branch] if (s100c)
{
(s100c = (se4d._udetail < 0.699999988));
}
[branch] if (s100c)
{
float se6c = f_grain_uint((se4d._up * float2(0.0179999992, 0.0299999993)), 55);
float s1010 = {0};
[branch] if ((_uuMode == 1))
{
(s1010 = 0.300000012);
}
else
{
(s1010 = 1.0);
}
float se6d = s1010;
(se56 = float2(31.0, 9.5));
(se55 = float3(0.0599999987, 0.0280000009, 0.319999993));
(se57 = 0.360000014);
(se54 = lerp(se54, (_uuTubes[17] + float3(0.100000001, 0.0199999996, 0.0)), ((0.379999995 * se6d) * f_ramp_(0.540000021, 0.74000001, se6c))));
(se54 = lerp(se54, _uuTubes[16], ((0.219999999 * se6d) * f_fall(0.439999998, 0.25999999, se6c))));
[branch] if ((_uuPass != 5))
{
[branch] if ((se4f.w > 0.839999974))
{
(se54 = lerp(se54, (_uuTubes[17] + float3(0.180000007, 0.0, 0.0)), (0.5 * se6d)));
}
else
{
[branch] if ((se4f.w < 0.100000001))
{
(se54 = lerp(se54, _uuTubes[14], (0.449999988 * se6d)));
}
else
{
[branch] if ((se4f.w < 0.159999996))
{
(se54 = lerp(se54, _uuTubes[12], (0.400000006 * se6d)));
}
}
}
}
}
bool s1014 = (se4d._umat == 10);
[branch] if (s1014)
{
(s1014 = (!se6a));
}
bool s1013 = s1014;
[branch] if (s1013)
{
(s1013 = (_uuPlace == 4));
}
bool s1012 = s1013;
[branch] if (s1012)
{
(s1012 = (se4d._up.y > (_uuHorizon - 4.0)));
}
bool s1011 = s1012;
[branch] if (s1011)
{
(s1011 = (se4d._ubulge < 0.0500000007));
}
[branch] if (s1011)
{
float se6e = f_lucky_uint(vec2_ctor((se4d._up.x * 0.00999999978), (se4d._up.y * 0.0299999993)), 56);
float se6f = f_grain_uint(vec2_ctor((se4d._up.x * 0.0199999996), (se4d._up.y * 0.0500000007)), 57);
(se54 = lerp(se54, _uuTubes[14], (0.159999996 + (0.219999999 * f_fall(900.0, 100.0, se4d._up.x)))));
(se54 = lerp(se54, _uuTubes[17], (0.239999995 * f_ramp_(0.300000012, 1.0, (((se4d._up.x * 0.600000024) + (se4d._up.y - _uuHorizon)) / 900.0)))));
bool s1015 = (_uuPass != 5);
[branch] if (s1015)
{
(s1015 = (se4f.w < (0.100000001 * f_ramp_(0.419999987, 0.660000026, se6f))));
}
[branch] if (s1015)
{
(se54 = lerp(se54, lerp(_uuTubes[13], _uuTubes[10], 0.449999988), 0.360000014));
}
else
{
bool s1016 = (_uuPass != 5);
[branch] if (s1016)
{
(s1016 = (se4f.w > (1.0 - (0.340000004 * f_fall(0.5, 0.300000012, se6e)))));
}
[branch] if (s1016)
{
(se54 = lerp(se54, _uuTubes[14], 0.600000024));
}
else
{
(se54 = lerp(se54, _uuTubes[17], (0.200000003 * se6e)));
}
}
(se56 = float2(33.0, 9.5));
(se52 = (0.219999999 * f_even(se6e)));
(se55 = float3(0.0450000018, 0.0199999996, 0.200000003));
}
[branch] if ((se4d._umat == 14))
{
(se56 = float2(32.0, 11.0));
(se55 = float3(0.0500000007, 0.0240000002, 0.280000001));
(se57 = 0.349999994);
(se54.x += (f_even(se50.w) * 0.0199999996));
}
[branch] if ((se4d._umat == 15))
{
(se56 = float2(24.0, 6.0));
[branch] if ((se4d._udetail < 0.649999976))
{
(se52 = 0.0500000007);
}
(se55 = float3(0.0500000007, 0.0140000004, 0.25));
}
(se4c._uang = (se52 + (f_even(se50.x) * se57)));
float s1017 = {0};
[branch] if (se65)
{
(s1017 = 0.0599999987);
}
else
{
(s1017 = 0.200000003);
}
(se4c._ubend = ((0.319999993 * f_ramp_(0.100000001, 0.449999988, se67)) + (f_even(se50.y) * s1017)));
bool se70 = (se4d._umat == 11);
[branch] if ((_uuPass == 5))
{
float s1018 = {0};
[branch] if ((se70 || se69))
{
(s1018 = 0.0120000001);
}
else
{
(s1018 = 0.0450000018);
}
(se54.x -= s1018);
(se54 = f_broken_float4(se54, (se55 * 0.600000024), se4f));
(se4c._ulen = (38.0 * lerp(1.0, 0.74000001, se53)));
(se4c._uwid = (22.0 * lerp(1.0, 0.800000012, se53)));
(se4c._ulab = se54);
(se4c._ulab2 = (se54 + float3(0.0299999993, 0.0, 0.0)));
(se4c._ubrush = f_pick(float2(0.0, 4.0), se4f.w));
(se4c._udry = 0.200000003);
(se4c._uheight = 0.300000012);
[branch] if ((se4d._umat != 15))
{
(sc91 = 11.0);
}
(sc92 = 2.0);
return;
}
(se54 = f_broken_float4(se54, se55, se4f));
(se4c._ulen = ((se56.x * lerp(0.600000024, 1.39999998, se4e.z)) * lerp(1.0, 0.419999987, se53)));
(se4c._uwid = ((se56.y * lerp(0.699999988, 1.29999995, se4e.w)) * lerp(1.0, 0.550000012, se53)));
float2 s1019 = {0, 0};
[branch] if ((se4f.w < 0.75))
{
(s1019 = float2(0.0, 4.0));
}
else
{
(s1019 = float2(4.0, 3.0));
}
(se4c._ubrush = f_pick(s1019, se50.w));
float s101a = {0};
[branch] if (se70)
{
(s101a = 0.419999987);
}
else
{
(s101a = 0.600000024);
}
(se4c._udry = s101a);
float s101b = {0};
[branch] if (se70)
{
(s101b = 0.699999988);
}
else
{
(s101b = 0.899999976);
}
(se4c._uheight = s101b);
[branch] if ((se4d._umat == 15))
{
float s101c = {0};
[branch] if ((_uuMode == 0))
{
(s101c = -0.0500000007);
}
else
{
(s101c = 0.0);
}
float s101d = {0};
[branch] if ((_uuMode == 0))
{
(s101d = (0.300000012 + (0.349999994 * se4f.w)));
}
else
{
float s101e = {0};
[branch] if ((_uuMode == 2))
{
(s101e = (0.449999988 + (0.349999994 * se4f.w)));
}
else
{
(s101e = (0.349999994 * se4f.w));
}
(s101d = s101e);
}
(se54 = lerp(se54, (_uuTubes[17] + vec3_ctor(s101c, 0.0, 0.0)), s101d));
}
bool se71 = (se4d._umat == 12);
[branch] if ((_uuPass == 2))
{
float s101f = {0};
[branch] if (se62)
{
(s101f = 0.300000012);
}
else
{
float s1020 = {0};
[branch] if (se71)
{
(s1020 = 0.239999995);
}
else
{
(s1020 = 0.449999988);
}
(s101f = s1020);
}
[branch] if ((se50.z > s101f))
{
(se4c._ualpha = 0.0);
return;
}
float s1021 = {0};
[branch] if (se69)
{
(s1021 = 0.00600000005);
}
else
{
float s1022 = {0};
[branch] if ((se70 || se62))
{
(s1022 = 0.0120000001);
}
else
{
(s1022 = 0.0299999993);
}
(s1021 = (s1022 + (0.0500000007 * max(se51, 0.0))));
}
(se54.x += s1021);
[branch] if ((!se71))
{
(se4c._ulen *= 0.75);
(se4c._uwid *= 0.720000029);
}
float s1024 = {0};
[branch] if (se62)
{
(s1024 = 0.0500000007);
}
else
{
(s1024 = 0.100000001);
}
bool s1023 = (se50.w < s1024);
[branch] if (s1023)
{
(s1023 = (!se70));
}
[branch] if (s1023)
{
float3 s1025 = {0, 0, 0};
[branch] if ((se50.x < 0.5))
{
(s1025 = _uuTubes[14]);
}
else
{
(s1025 = _uuTubes[9]);
}
float s1026 = {0};
[branch] if (se62)
{
(s1026 = 0.280000001);
}
else
{
(s1026 = 0.449999988);
}
(se54 = lerp(se54, s1025, (s1026 * f_ramp_(0.150000006, 0.550000012, se54.x))));
}
}
[branch] if ((_uuPass == 3))
{
float s1027 = {0};
[branch] if (se62)
{
(s1027 = 0.119999997);
}
else
{
float s1028 = {0};
[branch] if (se71)
{
(s1028 = 0.100000001);
}
else
{
(s1028 = 0.239999995);
}
(s1027 = s1028);
}
[branch] if ((se50.z > (s1027 * f_ramp_(-0.600000024, 0.100000001, se51))))
{
(se4c._ualpha = 0.0);
return;
}
float s1029 = {0};
[branch] if (se69)
{
(s1029 = 0.0219999999);
}
else
{
float s102a = {0};
[branch] if (se70)
{
(s102a = 0.0450000018);
}
else
{
float s102b = {0};
[branch] if (se71)
{
(s102b = 0.0500000007);
}
else
{
(s102b = 0.075000003);
}
(s102a = s102b);
}
(s1029 = s102a);
}
float s102c = {0};
[branch] if (se69)
{
(s102c = 0.00300000003);
}
else
{
(s102c = 0.0149999997);
}
(se54 += vec3_ctor(s1029, 0.0, s102c));
(se4c._ubrush = f_pick(float2(4.0, 3.0), se50.w));
(se4c._udry = 0.949999988);
(se4c._uwid *= 0.800000012);
}
[branch] if ((_uuPass == 4))
{
float s102e = {0};
[branch] if (se70)
{
(s102e = 0.75);
}
else
{
(s102e = 0.449999988);
}
bool s102d = ((se4d._udetail < s102e) || se71);
[branch] if ((!s102d))
{
bool s102f = se6a;
[branch] if (s102f)
{
(s102f = (_uuPlace == 4));
}
(s102d = s102f);
}
[branch] if (s102d)
{
(se4c._ualpha = 0.0);
return;
}
(se4c._ulen = lerp(12.0, 6.0, se53));
(se4c._uwid = lerp(5.0, 3.20000005, se53));
(se4c._udry = 0.200000003);
(se4c._ubrush = f_pick(float2(0.0, 4.0), se50.w));
(se54 = se4d._ulab);
(se54 = f_broken_float4(se54, (se55 * 0.550000012), se4f));
}
[branch] if (se65)
{
(se4c._uwid = max(se4c._uwid, 7.0));
(se4c._udry = 0.340000004);
}
[branch] if (se68)
{
(se4c._ualpha = 0.0);
}
bool s1031 = (se4d._udetail < 0.800000012);
[branch] if (s1031)
{
(s1031 = (se4d._umat != 15));
}
bool s1030 = s1031;
[branch] if (s1030)
{
(s1030 = (_uuPass != 4));
}
[branch] if (s1030)
{
float s1032 = {0};
[branch] if (se65)
{
(s1032 = lerp(9.0, 17.0, se66));
}
else
{
(s1032 = 8.0);
}
(sc91 = s1032);
}
(se4c._ulab = se54);
float s1033 = {0};
[branch] if (se69)
{
(s1033 = 0.0149999997);
}
else
{
(s1033 = 0.0399999991);
}
float s1034 = {0};
[branch] if (se69)
{
(s1034 = 0.00200000009);
}
else
{
(s1034 = 0.00800000038);
}
(se4c._ulab2 = (se54 + vec3_ctor(s1033, 0.0, s1034)));
float s1035 = {0};
bool s1036 = (se50.y < 0.5);
[branch] if ((!s1036))
{
(s1036 = (se4d._udetail > 0.600000024));
}
[branch] if ((s1036 || se65))
{
(s1035 = 1.0);
}
else
{
(s1035 = 5.0);
}
(sc92 = s1035);
}
void f_wall__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 se73, in _sField_0 se74, in float4 se75, in float4 se76, in float4 se77)
{
float3 se78 = se74._ulab;
float se79 = f_grain_uint((((se74._up * 0.00600000005) + 4.0) + (_uuTime * float2(0.00999999978, 0.00400000019))), 35);
(se78 = lerp(se78, _uuTubes[0], (0.25999999 * f_ramp_(0.400000006, 0.800000012, se79))));
(se78 = lerp(se78, _uuTubes[11], (0.180000007 * f_fall(0.550000012, 0.200000003, se79))));
(se78.yz *= 0.819999993);
[branch] if ((_uuMode == 2))
{
float s1037 = {0};
[branch] if ((_uuKey.x < 0.0))
{
(s1037 = 1.0);
}
else
{
(s1037 = -1.0);
}
float se7a = f_ramp_(-0.100000001, 0.949999988, ((((s1037 * (se74._up.x - 500.0)) / 500.0) + (0.5 * (se79 - 0.5))) + (0.300000012 * ((se74._up.y / 800.0) - 0.5))));
(se78 = lerp(se78, float3(0.699999988, 0.0520000011, 0.0759999976), ((0.660000026 * se7a) * (1.0 - (0.800000012 * _uuNight)))));
}
(se73._uang = ((1.14999998 + (f_even(f_grain_uint((se74._up * 0.00419999985), 36)) * 0.600000024)) + (f_even(se77.x) * 0.75)));
(se73._ubend = (f_even(se77.y) * 0.300000012));
[branch] if ((_uuPass == 0))
{
(se78.x -= 0.0299999993);
(se78 = f_broken_float4(se78, float3(0.0219999999, 0.00800000038, 0.119999997), se76));
(se73._ulab = se78);
(se73._ulab2 = (se78 + float3(0.0199999996, 0.0, 0.0)));
(se73._ulen = 84.0);
(se73._uwid = 27.0);
(se73._ubrush = f_pick(float2(12.0, 3.0), se76.w));
(se73._udry = 0.400000006);
(se73._uheight = 0.219999999);
return;
}
float s1039 = {0};
[branch] if ((_uuPass == 1))
{
(s1039 = 0.25);
}
else
{
float s103a = {0};
[branch] if ((_uuPass == 2))
{
(s103a = 0.100000001);
}
else
{
(s103a = 0.0500000007);
}
(s1039 = s103a);
}
bool s1038 = (se77.z > s1039);
[branch] if ((!s1038))
{
(s1038 = (_uuPass > 3));
}
[branch] if (s1038)
{
(se73._ualpha = 0.0);
return;
}
(se78 = f_broken_float4(se78, float3(0.0419999994, 0.0120000001, 0.300000012), se76));
[branch] if ((_uuPass > 1))
{
(se78.x += 0.0149999997);
}
(se73._ulen = lerp(54.0, 116.0, se75.z));
(se73._uwid = lerp(13.0, 25.0, se75.w));
[branch] if ((_uuPass > 1))
{
(se73._ulen *= 0.600000024);
(se73._uwid *= 0.449999988);
}
float se7b = frac(((_uuTime / (18.0 + (12.0 * se77.w))) + (se76.w * 7.0)));
(se73._up += (((se7b - 0.5) * 7.0) * vec2_ctor(cos(se73._uang), sin(se73._uang))));
(se73._ulab = se78);
(se73._ulab2 = (se78 + float3(0.0199999996, 0.0, 0.00300000003)));
(se73._ubrush = f_pick(float2(12.0, 3.0), se77.w));
(se73._ualpha = ((0.899999976 * f_ramp_(0.0, 0.25, se7b)) * f_fall(1.0, 0.75, se7b)));
(se73._udry = 0.660000026);
(se73._uheight = 0.300000012);
[branch] if ((_uuFaces > 0))
{
float4 se7c = f_headAt(se74._up);
[branch] if ((distance(se74._up, se7c.xy) < ((se7c.z * 0.620000005) + 60.0)))
{
(sc92 = 5.0);
}
}
}
void f_light__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 se7e, in _sField_0 se7f, in float4 se80, in float4 se81, in float4 se82)
{
float3 se83 = se7f._ulab;
(se7e._uang = (-0.5 + (f_even(se82.x) * 0.699999988)));
(se7e._ubend = (f_even(se82.y) * 0.400000006));
float se84 = {0.0};
float se85 = {0.0};
{ [loop] for(int se86 = {0}; (se86 < _uuLightCount); (se86++))
{
float4 se87 = _uuLights[int_ctor(clamp(float_ctor_int(se86), 0.0, 11.0))];
float2 se88 = (se7f._up - se87.xy);
float s103b = {0};
[branch] if ((se87.w > 1.5))
{
(s103b = 2.20000005);
}
else
{
(s103b = 1.5);
}
[branch] if ((length(se88) > (se87.z * s103b)))
{
continue;
}
bool s103d = (_uuWetSun > 0);
[branch] if (s103d)
{
(s103d = (se87.w < 0.5));
}
bool s103c = s103d;
[branch] if (s103c)
{
(s103c = (length(se88) < (se87.z * 1.39999998)));
}
[branch] if (s103c)
{
(se7e._ualpha = 0.0);
return;
}
[branch] if ((se87.w > 0.5))
{
(se84 = f_ramp_(38.0, 95.0, se87.z));
float s103e = {0};
[branch] if ((se87.w > 1.5))
{
(s103e = 0.850000024);
}
else
{
(s103e = 1.0);
}
(se85 = (min((length(se88) / se87.z), 1.20000005) * s103e));
float2 s103f = {0, 0};
[branch] if ((se87.w < 1.5))
{
(s103f = vec2_ctor((-se88.y), se88.x));
}
else
{
(s103f = se88);
}
(se7e._uang = lerp(se7e._uang, (f_angle(s103f) + (f_even(se82.x) * 0.699999988)), step(0.00999999978, se84)));
}
}
}
(se83 = f_broken_float4(se83, lerp(float3(0.0299999993, 0.0199999996, 0.100000001), float3(0.0799999982, 0.0500000007, 0.419999987), se84), se81));
(se83.x += 0.0199999996);
float se89 = (se84 * f_ramp_(0.75, 0.0500000007, (se85 + (f_even(se82.w) * 0.349999994))));
float se8a = (se84 * f_ramp_(0.449999988, 1.0, (se85 + (f_even(se82.w) * 0.400000006))));
(se83 = lerp(se83, float3(0.930000007, -0.00499999989, 0.0549999997), (0.550000012 * se89)));
(se83 = lerp(se83, vec3_ctor((se83.x - 0.100000001), lerp(se83.yz, float2(-0.00999999978, -0.0900000036), 0.449999988)), se8a));
[branch] if ((_uuPass == 5))
{
(se7e._ulen = 22.0);
(se7e._uwid = 11.0);
(se7e._udry = 0.200000003);
(se7e._uheight = 0.5);
(se7e._ubrush = f_pick(float2(0.0, 4.0), se81.w));
(se7e._ulab = se83);
(se7e._ulab2 = se83);
(sc91 = 9.0);
(sc92 = 1.0);
return;
}
bool s1041 = (_uuPass > 1);
[branch] if (s1041)
{
(s1041 = (se82.z > 0.5));
}
bool s1040 = s1041;
[branch] if ((!s1040))
{
(s1040 = (_uuPass == 4));
}
[branch] if (s1040)
{
(se7e._ualpha = 0.0);
return;
}
(se7e._ulen = (lerp(10.0, 22.0, se80.z) * (1.0 + (0.899999976 * se84))));
(se7e._uwid = (lerp(5.0, 9.0, se80.w) * (1.0 + (0.600000024 * se84))));
(se7e._ulab = se83);
(se7e._ulab2 = (se83 + float3(0.0299999993, 0.0, 0.00999999978)));
(se7e._ubrush = f_pick(float2(0.0, 4.0), se82.w));
(se7e._udry = 0.300000012);
(se7e._uheight = 1.20000005);
(sc91 = 8.0);
float s1042 = {0};
[branch] if ((se82.y < 0.699999988))
{
(s1042 = 0.0);
}
else
{
(s1042 = (3.0 + (8.0 * se84)));
}
(sc92 = s1042);
}
void f_hand__sTouch_0__sField_0_float4_float4_float4(inout _sTouch_0 se8c, in _sField_0 se8d, in float4 se8e, in float4 se8f, in float4 se90)
{
bool s1043 = (se8d._umat <= 2);
[branch] if ((!s1043))
{
(s1043 = (se8d._umat == 4));
}
bool se91 = s1043;
bool s1045 = (_uuPass == 0);
[branch] if (s1045)
{
(s1045 = (!se91));
}
bool s1044 = s1045;
[branch] if ((!s1044))
{
(s1044 = ((_uuPass == 5) && se91));
}
[branch] if (s1044)
{
(se8c._ualpha = 0.0);
return;
}
(sc90 = f_moodAt(se8d._up));
[branch] if ((se8d._umat == 4))
{
f_water__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
else
{
bool s1046 = (se8d._umat == 1);
[branch] if ((!s1046))
{
(s1046 = (se8d._umat == 2));
}
[branch] if (s1046)
{
f_sky__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
else
{
[branch] if ((se8d._umat == 0))
{
f_wall__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
else
{
[branch] if ((se8d._umat == 3))
{
f_light__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
else
{
[branch] if ((se8d._umat == 7))
{
f_leaves__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
else
{
bool s1047 = (se8d._umat == 5);
[branch] if ((!s1047))
{
(s1047 = (se8d._umat == 6));
}
[branch] if (s1047)
{
f_meadow__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
else
{
f_things__sTouch_0__sField_0_float4_float4_float4(se8c, se8d, se8e, se8f, se90);
}
}
}
}
}
}
[branch] if ((se8c._ualpha == 0.0))
{
return;
}
[branch] if ((sc91 > 0.0))
{
f_alongRim__sTouch_0__sField_0(se8c, se8d, sc91, se90.x);
}
[branch] if ((sc92 >= 0.0))
{
f_stayIn__sTouch_0_int(se8c, se8d._upart, sc92);
}
bool s1049 = (se8d._umat == 12);
[branch] if (s1049)
{
(s1049 = (se8d._uglow > 0.00999999978));
}
bool s1048 = s1049;
[branch] if (s1048)
{
(s1048 = (_uuPass != 5));
}
[branch] if (s1048)
{
(se8c._up.x += f_sway(se8d._up));
}
bool s104b = (_uuMode == 0);
[branch] if (s104b)
{
(s104b = (se8d._umat > 4));
}
bool s104a = s104b;
[branch] if (s104a)
{
(s104a = (se8d._umat != 6));
}
[branch] if (s104a)
{
float se92 = (1.0 - _uuNight);
[branch] if ((_uuPass == 5))
{
float3 s104c = {0, 0, 0};
bool s104d = (se8d._umat == 7);
[branch] if (s104d)
{
(s104d = (se8d._uglow < 0.00999999978));
}
[branch] if (s104d)
{
(s104c = _uuTubes[10]);
}
else
{
float3 s104e = {0, 0, 0};
bool s104f = (se8d._umat >= 8);
[branch] if (s104f)
{
(s104f = (se8d._umat <= 11));
}
[branch] if (s104f)
{
(s104e = _uuTubes[17]);
}
else
{
(s104e = se8d._ulab);
}
(s104c = s104e);
}
float3 se93 = s104c;
(se8c._ulab.yz = lerp(se8c._ulab.yz, se93.yz, 0.349999994));
(se8c._ulab2.yz = lerp(se8c._ulab2.yz, se93.yz, 0.349999994));
}
bool s1050 = (se8d._umat == 7);
[branch] if (s1050)
{
(s1050 = (se8d._uglow < 0.00999999978));
}
[branch] if (s1050)
{
(se92 *= 0.649999976);
}
(se8c._ulab.x = lerp(se8c._ulab.x, f_key_(se8c._ulab.x), se92));
(se8c._ulab2.x = lerp(se8c._ulab2.x, f_key_(se8c._ulab2.x), se92));
}
bool s1054 = (_uuMode == 2);
[branch] if (s1054)
{
(s1054 = (se8d._umat >= 7));
}
bool s1053 = s1054;
[branch] if (s1053)
{
(s1053 = (se8d._umat <= 13));
}
bool s1052 = s1053;
[branch] if (s1052)
{
(s1052 = (se8d._umat != 11));
}
bool s1051 = s1052;
[branch] if (s1051)
{
bool s1056 = (se8d._uglow < 0.00999999978);
[branch] if ((!s1056))
{
(s1056 = (se8d._umat == 12));
}
bool s1055 = s1056;
[branch] if ((!s1055))
{
bool s1058 = (se8d._umat == 13);
[branch] if ((!s1058))
{
(s1058 = (se8d._umat == 10));
}
bool s1057 = s1058;
[branch] if (s1057)
{
(s1057 = (se8d._uglow < 0.0199999996));
}
(s1055 = s1057);
}
(s1051 = s1055);
}
[branch] if (s1051)
{
float se94 = f_lit(se8d._un);
float se95 = frac((se8f.w * 7.13000011));
float3 s1059 = {0, 0, 0};
[branch] if ((_uuPass == 5))
{
(s1059 = float3(0.0, 0.0850000009, 0.061999999));
}
else
{
float3 s105a = {0, 0, 0};
[branch] if ((se94 < 0.119999997))
{
float3 s105b = {0, 0, 0};
[branch] if ((se95 < 0.5))
{
(s105b = float3(-0.0199999996, -0.0120000001, -0.109999999));
}
else
{
(s105b = float3(-0.00999999978, 0.0460000001, -0.0799999982));
}
(s105a = s105b);
}
else
{
(s105a = float3(0.0199999996, 0.0799999982, 0.0719999969));
}
(s1059 = s105a);
}
float3 se96 = s1059;
float s105c = {0};
[branch] if ((_uuPass == 5))
{
(s105c = 0.400000006);
}
else
{
float s105d = {0};
[branch] if ((se95 < 0.360000014))
{
(s105d = 0.419999987);
}
else
{
(s105d = 0.0);
}
(s105c = s105d);
}
float s105e = {0};
bool s105f = (se8d._ubulge < 0.0500000007);
[branch] if (s105f)
{
(s105f = (se8d._udetail < 0.449999988));
}
[branch] if (s105f)
{
(s105e = 0.349999994);
}
else
{
(s105e = 1.0);
}
float se97 = ((s105c * (1.0 - (0.5 * _uuNight))) * s105e);
(se8c._ulab = vec3_ctor((se8c._ulab.x + se96.x), lerp(se8c._ulab.yz, se96.yz, se97)));
(se8c._ulab2 = vec3_ctor((se8c._ulab2.x + se96.x), lerp(se8c._ulab2.yz, se96.yz, se97)));
(se8c._ulab.x = lerp(se8c._ulab.x, (0.620000005 + ((se8c._ulab.x - 0.699999988) * 1.17999995)), (1.0 - _uuNight)));
(se8c._ulab2.x = lerp(se8c._ulab2.x, (0.620000005 + ((se8c._ulab2.x - 0.699999988) * 1.17999995)), (1.0 - _uuNight)));
}
}
void f_plan_()
{
int2 se99 = ivec2_ctor(gl_FragCoord.xy);
uint se9a = uint_ctor_int((_uuGrid.x * _uuGrid.y));
uint se9b = uint_ctor_int((((se99.y - _uuRow) * 256) + se99.x));
(sc34 = (sc35 = (sc36 = (sc37 = float4(0.0, 0.0, 0.0, 0.0)))));
[branch] if ((se9b >= se9a))
{
return;
}
uint se9c = (((se9b * _uuStride) + _uuSalt) % se9a);
uint se9d = ((se9c * 3) + (_uuSalt * 7919));
float4 se9e = f_rnd4_uint(se9d);
float4 se9f = f_rnd4_uint((se9d ^ 1540483477));
float4 sea0 = f_rnd4_uint((se9d ^ 2654435769));
float2 sea1 = (((vec2_ctor(float_ctor_uint((se9c % uint_ctor_int(_uuGrid.x))), float_ctor_uint((se9c / uint_ctor_int(_uuGrid.x)))) + 0.5) / vec2_ctor_int2(_uuGrid)) * float2(1000.0, 800.0));
_sField_0 sea2 = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
(sea2._up = (sea1 + ((((se9e.xy - 0.5) * _uuJitter) / vec2_ctor_int2(_uuGrid)) * float2(1000.0, 800.0))));
float4 sea3 = f_idAt(sea2._up);
float2 sea4 = (clamp(sea2._up, float2(0.0, 0.0), float2(1000.0, 800.0)) / float2(1000.0, 800.0));
(sea2._umat = int_ctor(((sea3.x * 255.0) + 0.5)));
(sea2._upart = int_ctor(((sea3.y * 255.0) + 0.5)));
(sea2._uglow = sea3.w);
float s1060 = {0};
bool s1061 = (sea2._umat <= 1);
[branch] if ((!s1061))
{
(s1061 = (sea2._umat == 4));
}
[branch] if (s1061)
{
(s1060 = 0.0);
}
else
{
(s1060 = _uuLod);
}
(sea2._ulab = f_colourAt(sea2._up, s1060));
float4 sea5 = gl_texture2DLod(_uuFlow, sea4, 0.0);
(sea2._udir = f_half_(sea5.xy));
(sea2._uconf = sea5.z);
float4 sea6 = gl_texture2DLod(_uuForm, sea4, 0.0);
(sea2._un = vec3_ctor(sea6.xy, sqrt(max((1.0 - dot(sea6.xy, sea6.xy)), 0.0199999996))));
(sea2._uh = sea6.z);
(sea2._ubulge = sea6.w);
(sea2._udetail = gl_texture2DLod(_uuGuide, sea4, 0.0).w);
_sTouch_0 sea7 = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
(sea7._up = sea2._up);
(sea7._uang = (sea7._ubend = 0.0));
(sea7._ulen = _uuSize.x);
(sea7._uwid = _uuSize.y);
(sea7._ulab = (sea7._ulab2 = sea2._ulab));
(sea7._ualpha = 1.0);
(sea7._udry = 0.400000006);
(sea7._uheight = 1.0);
(sea7._ubrush = 0.0);
f_hand__sTouch_0__sField_0_float4_float4_float4(sea7, sea2, se9e, se9f, sea0);
bool s1063 = (sea7._ualpha < 0.0199999996);
[branch] if ((!s1063))
{
(s1063 = (sea7._ulen < 0.5));
}
bool s1062 = s1063;
[branch] if ((!s1062))
{
(s1062 = (sea7._uwid < 0.300000012));
}
[branch] if (s1062)
{
return;
}
float s1064 = {0};
[branch] if ((sea0.w < 0.5))
{
(s1064 = (-sea7._ulen));
}
else
{
(s1064 = sea7._ulen);
}
float s1065 = {0};
[branch] if ((sea0.z < 0.5))
{
(s1065 = (-sea7._uwid));
}
else
{
(s1065 = sea7._uwid);
}
(sc34 = vec4_ctor((sea7._up - sea1), s1064, s1065));
(sc35 = vec4_ctor(f_fromLab(sea7._ulab), sea7._ualpha));
(sc36 = vec4_ctor(f_fromLab(sea7._ulab2), sea7._uheight));
(sc37 = vec4_ctor(sea7._uang, sea7._ubend, sea7._ubrush, sea7._udry));
}
struct PS_OUTPUT
{
    float4 out_oAll : SV_TARGET0;
};

PS_OUTPUT generateOutput()
{
    PS_OUTPUT output;
    output.out_oAll = out_oAll;
    return output;
}


PS_OUTPUT main(PS_INPUT input){
    float rhw = 1.0 / input.gl_FragCoord.w;
    gl_FragCoord.x = input.dx_Position.x - dx_FragCoordOffset.x;
    gl_FragCoord.y = input.dx_Position.y - dx_FragCoordOffset.y;
    gl_FragCoord.z = input.dx_Position.z;
    gl_FragCoord.w = rhw;

f_plan_();
float4 s1066 = {0, 0, 0, 0};
[branch] if ((_uuQuarter == 0))
{
(s1066 = sc34);
}
else
{
float4 s1067 = {0, 0, 0, 0};
[branch] if ((_uuQuarter == 1))
{
(s1067 = sc35);
}
else
{
float4 s1068 = {0, 0, 0, 0};
[branch] if ((_uuQuarter == 2))
{
(s1068 = sc36);
}
else
{
(s1068 = sc37);
}
(s1067 = s1068);
}
(s1066 = s1067);
}
(out_oAll = s1066);
return generateOutput();
}

