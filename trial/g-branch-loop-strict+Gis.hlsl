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
    float2 _ucell;
    float2 _udir;
    float3 _ulab;
    float3 _un;
    float _uconf;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    float _uair;
    int _umat;
};
#pragma pack_matrix(row_major)
struct rm__sField_0
{
    float2 _up;
    float2 _ucell;
    float2 _udir;
    float3 _ulab;
    float3 _un;
    float _uconf;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    float _uair;
    int _umat;
};
#pragma pack_matrix(column_major)
struct std__sField_0
{
    float2 _up;
    float2 _ucell;
    float2 _udir;
    float3 _ulab;
    float3 _un;
    float _uconf;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    float _uair;
    int _umat;
};
#pragma pack_matrix(row_major)
struct std_rm__sField_0
{
    float2 _up;
    float2 _ucell;
    float2 _udir;
    float3 _ulab;
    float3 _un;
    float _uconf;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    float _uair;
    int _umat;
};
#pragma pack_matrix(column_major)
struct std_fp__sField_0
{
    float2 _up;
    float2 _ucell;
    float2 _udir;
    float pad_0;
    float pad_1;
    float3 _ulab;
    float pad_2;
    float3 _un;
    float _uconf;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    float _uair;
    int _umat;
    float pad_3;
    float pad_4;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sField_0
{
    float2 _up;
    float2 _ucell;
    float2 _udir;
    float pad_5;
    float pad_6;
    float3 _ulab;
    float pad_7;
    float3 _un;
    float _uconf;
    float _uh;
    float _ubulge;
    float _udetail;
    float _uglow;
    float _uair;
    int _umat;
    float pad_8;
    float pad_9;
};
#pragma pack_matrix(column_major)
struct _sStroke_0
{
    float2 _up;
    float _ulen;
    float _uwid;
    float _uturn;
    float _ubend;
    float _ufollow;
    float3 _ulab;
    float3 _ulab2;
    float _udry;
    float _usoft;
    float _uheight;
    float _ufoot;
    float _uwet;
    bool _uclip;
};
#pragma pack_matrix(row_major)
struct rm__sStroke_0
{
    float2 _up;
    float _ulen;
    float _uwid;
    float _uturn;
    float _ubend;
    float _ufollow;
    float3 _ulab;
    float3 _ulab2;
    float _udry;
    float _usoft;
    float _uheight;
    float _ufoot;
    float _uwet;
    bool _uclip;
};
#pragma pack_matrix(column_major)
struct std__sStroke_0
{
    float2 _up;
    float _ulen;
    float _uwid;
    float _uturn;
    float _ubend;
    float _ufollow;
    float3 _ulab;
    float3 _ulab2;
    float _udry;
    float _usoft;
    float _uheight;
    float _ufoot;
    float _uwet;
    bool _uclip;
};
#pragma pack_matrix(row_major)
struct std_rm__sStroke_0
{
    float2 _up;
    float _ulen;
    float _uwid;
    float _uturn;
    float _ubend;
    float _ufollow;
    float3 _ulab;
    float3 _ulab2;
    float _udry;
    float _usoft;
    float _uheight;
    float _ufoot;
    float _uwet;
    bool _uclip;
};
#pragma pack_matrix(column_major)
struct std_fp__sStroke_0
{
    float2 _up;
    float _ulen;
    float _uwid;
    float _uturn;
    float _ubend;
    float _ufollow;
    float pad_10;
    float3 _ulab;
    float pad_11;
    float3 _ulab2;
    float _udry;
    float _usoft;
    float _uheight;
    float _ufoot;
    float _uwet;
    bool _uclip;
    float pad_12;
    float pad_13;
    float pad_14;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sStroke_0
{
    float2 _up;
    float _ulen;
    float _uwid;
    float _uturn;
    float _ubend;
    float _ufollow;
    float pad_15;
    float3 _ulab;
    float pad_16;
    float3 _ulab2;
    float _udry;
    float _usoft;
    float _uheight;
    float _ufoot;
    float _uwet;
    bool _uclip;
    float pad_17;
    float pad_18;
    float pad_19;
};
#pragma pack_matrix(column_major)
struct _sEddy_0
{
    float2 _ua;
    float2 _ub;
    float2 _uc;
    float _uR;
    float _upitch;
};
#pragma pack_matrix(row_major)
struct rm__sEddy_0
{
    float2 _ua;
    float2 _ub;
    float2 _uc;
    float _uR;
    float _upitch;
};
#pragma pack_matrix(column_major)
struct std__sEddy_0
{
    float2 _ua;
    float2 _ub;
    float2 _uc;
    float _uR;
    float _upitch;
};
#pragma pack_matrix(row_major)
struct std_rm__sEddy_0
{
    float2 _ua;
    float2 _ub;
    float2 _uc;
    float _uR;
    float _upitch;
};
#pragma pack_matrix(column_major)
struct std_fp__sEddy_0
{
    float2 _ua;
    float2 _ub;
    float2 _uc;
    float _uR;
    float _upitch;
};
#pragma pack_matrix(row_major)
struct std_rm_fp__sEddy_0
{
    float2 _ua;
    float2 _ub;
    float2 _uc;
    float _uR;
    float _upitch;
};
#pragma pack_matrix(column_major)
_sEddy_0 _sEddy_0_ctor(float2 x0, float2 x1, float2 x2, float x3, float x4)
{
    _sEddy_0 structure = { x0, x1, x2, x3, x4};
    return structure;
}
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
float2 vec2_ctor_int_int(int x0, int x1)
{
    return float2(x0, x1);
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
float4 vec4_ctor(float2 x0, float2 x1)
{
    return float4(x0, x1);
}
float4 vec4_ctor(float3 x0, float x1)
{
    return float4(x0, x1);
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
uint uint_ctor(float x0)
{
    return uint(x0);
}
uint uint_ctor_int(int x0)
{
    return uint(x0);
}
// Uniforms

uniform float _uuTime : register(c0);
uniform float _uuNight : register(c1);
uniform float _uuHorizon : register(c2);
uniform float _uuSeed : register(c3);
uniform float3 _uuKey : register(c4);
uniform float4 _uuLights[12] : register(c5);
uniform int _uuLightCount : register(c17);
uniform float2 _uuSize : register(c18);
uniform float _uuJitter : register(c19);
uniform float _uuLod : register(c20);
uniform float _uuZoom : register(c21);
uniform int _uuPass : register(c22);
uniform int _uuRow : register(c23);
uniform int2 _uuGrid : register(c24);
uniform uint _uuStride : register(c25);
uniform uint _uuSalt : register(c26);
uniform int _uuPicked : register(c27);
uniform float _uuSkyline : register(c28);
uniform float3 _uuTube[6] : register(c29);
uniform float4 _uuGlow[64] : register(c35);
uniform float3 _uuGlowLab[64] : register(c99);
uniform int _uuGlows : register(c163);
uniform int _uuQuarter : register(c164);
static const uint _uuAlbedo = 0;
static const uint _uuFlow = 1;
static const uint _uuForm = 2;
static const uint _uuGuide = 3;
static const uint _uuIds = 4;
static const uint _uuPick = 5;
uniform Texture2D<float4> textures2D[6] : register(t0);
uniform SamplerState samplers2D[6] : register(s0);
#define ANGLE_USES_NESTED_BREAK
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
    SamplerMetadata samplerMetadata[6] : packoffset(c4);
};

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
;
static float4 sc3f = {0, 0, 0, 0};
static float4 sc40 = {0, 0, 0, 0};
static float4 sc41 = {0, 0, 0, 0};
static float4 sc42 = {0, 0, 0, 0};
static float scbe[16] = {42.0, 50.0, 48.0, 32.0, 42.0, 20.0, 30.0, 21.0, 32.0, 40.0, 54.0, 26.0, 48.0, 28.0, 40.0, 26.0};
static float scbf[16] = {8.80000019, 7.4000001, 9.19999981, 8.39999962, 6.4000001, 7.5999999, 6.80000019, 7.0, 6.5999999, 10.0, 7.5999999, 11.0, 8.39999962, 7.0, 8.39999962, 6.80000019};
static float scc0[16] = {0.270000011, 0.100000001, 0.200000003, 0.0599999987, 0.0900000036, 0.239999995, 0.239999995, 0.419999987, 0.150000006, 0.100000001, 0.119999997, 0.200000003, 0.119999997, 0.159999996, 0.150000006, 0.200000003};
static float scc1[16] = {0.0700000003, 0.119999997, 0.0500000007, 0.075000003, 0.109999999, 0.104999997, 0.0879999995, 0.125, 0.0850000009, 0.0299999993, 0.0520000011, 0.0500000007, 0.0850000009, 0.0560000017, 0.0900000036, 0.0599999987};
static float scc2[16] = {0.159999996, 0.119999997, 0.100000001, 0.159999996, 0.300000012, 0.280000001, 0.300000012, 0.239999995, 0.159999996, 0.140000001, 0.159999996, 0.200000003, 0.159999996, 0.119999997, 0.100000001, 0.100000001};
static float scc3[16] = {0.100000001, 0.0, 0.140000001, 0.0, 0.0599999987, 0.419999987, 0.419999987, 0.550000012, 0.400000006, 0.140000001, 0.119999997, 0.340000004, 0.25999999, 0.219999999, 0.200000003, 0.200000003};
static float scc4[16] = {0.800000012, 0.850000024, 1.29999995, 1.5, 0.949999988, 1.0, 1.20000005, 0.75, 0.75, 0.850000024, 0.600000024, 0.419999987, 0.699999988, 0.75, 0.949999988, 0.5};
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
float2 sda0 = {0, 0};
[branch] if ((sbe4 > 0.0))
{
(sda0 = (sbe3 * rsqrt(sbe4)));
}
else
{
(sda0 = float2(0.0, 0.0));
}
return sda0;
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
float f_vnoise_uint(in float2 sbfb, in uint sbfc)
{
int2 sbfd = ivec2_ctor(floor(sbfb));
float2 sbfe = frac(sbfb);
(sbfe = (((sbfe * sbfe) * sbfe) * ((sbfe * ((sbfe * 6.0) - 15.0)) + 10.0)));
return lerp(lerp(f_hash2_int2_uint(sbfd, sbfc), f_hash2_int2_uint((sbfd + int2(1, 0)), sbfc), sbfe.x), lerp(f_hash2_int2_uint((sbfd + int2(0, 1)), sbfc), f_hash2_int2_uint((sbfd + int2(1, 1)), sbfc), sbfe.x), sbfe.y);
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
float2 f_half_(in float2 sc1c)
{
float sc1d = length(sc1c);
[branch] if ((sc1d < 9.99999975e-06))
{
return float2(1.0, 0.0);
}
(sc1c /= sc1d);
float2 sda1 = {0, 0};
[branch] if ((sc1c.x < -0.999499977))
{
(sda1 = float2(0.0, 1.0));
}
else
{
(sda1 = f_unit_(vec2_ctor((1.0 + sc1c.x), sc1c.y)));
}
return sda1;
}
float2 f_rot(in float2 sc1f, in float sc20)
{
float sc21 = cos(sc20);
float sc22 = sin(sc20);
return vec2_ctor(((sc21 * sc1f.x) - (sc22 * sc1f.y)), ((sc22 * sc1f.x) + (sc21 * sc1f.y)));
}
uint f_cellOf_int(in int sc3c)
{
[branch] if ((_uuPicked < 0))
{
return (((uint_ctor_int(sc3c) * _uuStride) + _uuSalt) % uint_ctor_int((_uuGrid.x * _uuGrid.y)));
}
int2 sc3d = ivec2_ctor(((gl_texture2DFetch(_uuPick, ivec2_ctor_int_int((sc3c % 256), (sc3c / 256)), 0).xy * 255.0) + 0.5));
return uint_ctor_int((sc3d.x + (sc3d.y * 256)));
}
float2 f_flowAt(in float2 sc46)
{
return f_half_(gl_texture2DLod(_uuFlow, (sc46 / float2(1000.0, 800.0)), 0.0).xy);
}
float4 f_idAt(in float2 sc48)
{
return gl_texture2DFetch(_uuIds, ivec2_ctor(clamp(sc48, float2(0.0, 0.0), float2(999.0, 799.0))), 0);
}
float f_lit(in float3 sc4a)
{
return (dot(sc4a, _uuKey) - _uuKey.z);
}
float f_pick_int2(in int2 sc4c, in float sc4d)
{
return (float_ctor_int(sc4c.x) + floor(((sc4d * float_ctor_int(sc4c.y)) * 0.999000013)));
}
float f_comb_uint(in float2 sc4f, in float sc50, in float sc51, in uint sc52)
{
float sc53 = f_vnoise_uint((sc4f / sc50), sc52);
float sc54 = {1.0};
float2 sc55 = f_flowAt(sc4f);
{ [loop] for(int sc56 = {0}; (sc56 < 2); (sc56++))
{
float2 sc57 = sc4f;
float2 sda2 = {0, 0};
[branch] if ((sc56 == 0))
{
(sda2 = sc55);
}
else
{
(sda2 = (-sc55));
}
float2 sc58 = sda2;
{ [loop] for(int sc59 = {0}; (sc59 < 4); (sc59++))
{
(sc57 += ((sc58 * sc51) + float2(0.0, 0.0)));
float2 sc5a = f_flowAt(sc57);
float2 sda3 = {0, 0};
[branch] if ((dot(sc5a, sc58) < 0.0))
{
(sda3 = ((-sc5a) + float2(0.0, 0.0)));
}
else
{
(sda3 = (sc5a + float2(0.0, 0.0)));
}
(sc58 = (sda3 + float2(0.0, 0.0)));
float sc5b = (1.0 - (0.180000007 * float_ctor_int(sc59)));
(sc53 += ((sc5b * f_vnoise_uint((sc57 / sc50), sc52)) + 0.0));
(sc54 += (sc5b + 0.0));
}
}
}
}
return clamp((((sc53 / sc54) - 0.5) * 4.5999999), -1.0, 1.0);
}
float4 f_brushful_uint(in float2 sc5d, in float2 sc5e, in float2 sc5f, in uint sc60)
{
float2 sc61 = (floor((((sc5d / sc5e) + (0.899999976 * vec2_ctor(f_vnoise_uint((sc5d / 37.0), (sc60 + 1)), f_vnoise_uint((sc5d / 37.0), (sc60 + 2))))) + (0.400000006 * (sc5f - 0.5)))) + 64.0);
return f_rnd4_uint((((uint_ctor(sc61.x) * 1973) + (uint_ctor(sc61.y) * 9277)) + (sc60 * 101)));
}
float f_part(in float2 sc63)
{
float4 sc64 = f_idAt(sc63);
float sda4 = {0};
[branch] if (((sc64.x * 255.0) < 3.5))
{
(sda4 = 0.0);
}
else
{
(sda4 = sc64.y);
}
return sda4;
}
float2 f_inward(in float2 sc66, in float sc67)
{
float sc68 = f_part(sc66);
float2 sc69 = {0.0, 0.0};
{ [loop] for(int sc6a = {0}; (sc6a < 8); (sc6a++))
{
float sc6b = (0.785398006 * float_ctor_int(sc6a));
float2 sc6c = vec2_ctor(cos(sc6b), sin(sc6b));
[branch] if ((abs((f_part((sc66 + (sc6c * sc67))) - sc68)) > 0.00200000009))
{
(sc69 -= sc6c);
}
}
}
float2 sda5 = {0, 0};
[branch] if ((dot(sc69, sc69) < 0.00999999978))
{
(sda5 = sc66);
}
else
{
(sda5 = (sc66 + (f_unit_(sc69) * sc67)));
}
return sda5;
}
float f_trace__sStroke_0_float2(in _sStroke_0 sc6e, in float2 sc6f, in float sc70, in float sc71, inout float2 sc72[2])
{
float sc73 = (0.5 * sc6e._ulen);
float sc74 = (sc73 / 4.0);
float sc75 = {0.0};
float sda6 = {0};
[branch] if ((sc70 < 0.0))
{
(sda6 = 0.0);
}
else
{
(sda6 = f_part(sc6e._up));
}
float sc76 = sda6;
{ [loop] for(int sc77 = {0}; (sc77 < 2); (sc77++))
{
float sda7 = {0};
[branch] if ((sc77 == 0))
{
(sda7 = 1.0);
}
else
{
(sda7 = -1.0);
}
float sc78 = sda7;
float sc79 = {0.0};
float2 sc7a = sc6e._up;
float2 sc7b = (sc6f * sc78);
{ [loop] for(int sc7c = {0}; (sc7c < 4); (sc7c++))
{
float sc7d = (((sc78 * sc6e._ubend) * (float_ctor_int(sc7c) + 0.5)) * 0.125);
float2 sc7e = f_rot(sc7b, sc7d);
float2 sc7f = f_rot(f_flowAt((sc7a + ((sc7e * sc74) * 0.5))), sc6e._uturn);
float2 sda8 = {0, 0};
[branch] if ((dot(sc7f, sc7b) < 0.0))
{
(sda8 = ((-sc7f) + float2(0.0, 0.0)));
}
else
{
(sda8 = (sc7f + float2(0.0, 0.0)));
}
(sc7b = (f_unit_((lerp(sc7b, sda8, sc6e._ufollow) + 9.99999975e-06)) + float2(0.0, 0.0)));
(sc7e = (f_rot(sc7b, sc7d) + float2(0.0, 0.0)));
bool sda9 = (sc70 < 0.0);
[branch] if ((!sda9))
{
(sda9 = ((abs((f_part((sc7a + (sc7e * sc74))) - sc76)) < 0.00200000009) + false));
}
[branch] if (sda9)
{
(sc7a += ((sc7e * sc74) + float2(0.0, 0.0)));
(sc79 += (sc74 + 0.0));
continue;
}
{ for(float sc80 = (sc74 * 0.5); (sc80 > 0.400000006); (sc80 *= (0.5 + 0.0)))
{
[branch] if ((abs((f_part((sc7a + (sc7e * sc80))) - sc76)) < 0.00200000009))
{
(sc7a += ((sc7e * sc80) + float2(0.0, 0.0)));
(sc79 += (sc80 + 0.0));
}
}
}
break;
}
}
float sc81 = (sc73 - sc79);
[branch] if ((sc71 > 0.0))
{
[branch] if ((sc81 > 0.00999999978))
{
(sc81 = sc70);
}
else
{
{ [loop] for(int sc82 = {1}; (sc82 <= 5); (sc82++))
{
[branch] if ((abs((f_part((sc7a + (((sc7b * sc71) * float_ctor_int(sc82)) / 5.0))) - sc76)) > 0.00200000009))
{
float sc83 = ((sc71 * (float_ctor_int(sc82) - 1.0)) / 5.0);
{ for(float sc84 = (sc71 / 10.0); (sc84 > 0.5); (sc84 *= (0.5 + 0.0)))
{
[branch] if ((abs((f_part((sc7a + (sc7b * (sc83 + sc84)))) - sc76)) < 0.00200000009))
{
(sc83 += (sc84 + 0.0));
}
}
}
float sc85 = (1.0 - f_ramp_(0.600000024, 1.0, (sc83 / sc71)));
(sc7a += (((sc7b * sc83) * sc85) + float2(0.0, 0.0)));
(sc79 += ((sc83 * sc85) + 0.0));
(sc81 = ((sc70 * sc85) + 0.0));
break;
}
}
}
}
}
[branch] if ((sc70 > 0.0))
{
float sc86 = min(sc70, sc81);
(sc7a += (f_rot(sc7b, ((sc78 * sc6e._ubend) * 0.439999998)) * sc86));
(sc79 += sc86);
}
(sc72[int_ctor(clamp(float_ctor_int(sc77), 0.0, 1.0))] = (sc7a - sc6e._up));
(sc75 += sc79);
}
}
return sc75;
}
float f_skyTall()
{
return clamp(_uuSkyline, 170.0, 640.0);
}
_sEddy_0 f_eddyAt(in float2 sc94, in float sc95, in float sc96, in float sc97, in float sc98)
{
float2 sc99 = (sc96 * vec2_ctor(cos(sc95), sin(sc95)));
return _sEddy_0_ctor((sc94 - sc99), (sc94 + sc99), sc94, sc97, sc98);
}
float2 f_weather()
{
float4 sc9b = f_rnd4_uint(((uint_ctor(_uuSeed) * 7) + 77));
float sdaa = {0};
[branch] if ((sc9b.x < 0.5))
{
(sdaa = -1.0);
}
else
{
(sdaa = 1.0);
}
float sdab = {0};
bool sdac = (_uuNight > 0.5);
[branch] if ((!sdac))
{
(sdac = (sc9b.y < 0.439999998));
}
[branch] if (sdac)
{
(sdab = 0.0);
}
else
{
float sdad = {0};
[branch] if ((sc9b.y < 0.74000001))
{
(sdad = 1.0);
}
else
{
(sdad = 2.0);
}
(sdab = sdad);
}
return vec2_ctor(sdaa, sdab);
}
void f_skyEddies__sEddy_0__sEddy_0(in float2 sc9d, inout _sEddy_0 sc9e, inout _sEddy_0 sc9f)
{
float4 sca0 = f_rnd4_uint(((uint_ctor(_uuSeed) * 7) + 5));
float sca1 = f_skyTall();
float sca2 = clamp((sca1 / 520.0), 0.419999987, 1.04999995);
float2 sca3 = vec2_ctor(lerp(340.0, 660.0, sca0.x), (sca1 * lerp(0.370000005, 0.550000012, sca0.y)));
{ [loop] for(int sca4 = {0}; (sca4 < _uuLightCount); (sca4++))
{
[branch] if ((_uuLights[int_ctor(clamp(float_ctor_int(sca4), 0.0, 11.0))].w < 1.5))
{
float sca5 = (sca3.x - _uuLights[int_ctor(clamp(float_ctor_int(sca4), 0.0, 11.0))].x);
float sca6 = {330.0};
[branch] if ((abs(sca5) < sca6))
{
float sdae = {0};
[branch] if ((_uuLights[int_ctor(clamp(float_ctor_int(sca4), 0.0, 11.0))].x < 500.0))
{
(sdae = sca6);
}
else
{
(sdae = (-sca6));
}
(sca3.x = (_uuLights[int_ctor(clamp(float_ctor_int(sca4), 0.0, 11.0))].x + sdae));
}
}
}
}
float sca7 = lerp(0.200000003, 0.899999976, sca0.z);
float sdaf = {0};
[branch] if ((sca3.x < 500.0))
{
(sdaf = 1.0);
}
else
{
(sdaf = -1.0);
}
float sca8 = sdaf;
[branch] if ((sc9d.x < 0.0))
{
(sca7 = (3.14159274 - sca7));
}
bool sca9 = (sc9d.y > 0.5);
float sdb0 = {0};
[branch] if (sca9)
{
(sdb0 = 25.0);
}
else
{
(sdb0 = 40.0);
}
float sdb1 = {0};
[branch] if (sca9)
{
(sdb1 = 122.0);
}
else
{
(sdb1 = 190.0);
}
(sc9e = f_eddyAt(sca3, sca7, (sdb0 * sca2), (sdb1 * sca2), (0.330000013 * sc9d.x)));
float2 sdb2 = {0, 0};
[branch] if (sca9)
{
(sdb2 = vec2_ctor((sca8 * lerp(235.0, 330.0, sca0.w)), (sca1 * lerp(-0.100000001, 0.119999997, sca0.z))));
}
else
{
(sdb2 = (sca2 * vec2_ctor((sca8 * lerp(196.0, 250.0, sca0.z)), lerp(-60.0, 104.0, sca0.w))));
}
float sdb3 = {0};
[branch] if (sca9)
{
(sdb3 = (sca7 + 0.300000012));
}
else
{
(sdb3 = lerp(-0.600000024, 0.600000024, sca0.w));
}
float sdb4 = {0};
[branch] if (sca9)
{
(sdb4 = 17.0);
}
else
{
(sdb4 = 15.0);
}
float sdb5 = {0};
[branch] if (sca9)
{
(sdb5 = lerp(74.0, 104.0, sca0.x));
}
else
{
(sdb5 = lerp(96.0, 124.0, sca0.x));
}
float sdb6 = {0};
[branch] if (sca9)
{
(sdb6 = 0.330000013);
}
else
{
(sdb6 = 0.200000003);
}
(sc9f = f_eddyAt((sca3 + sdb2), sdb3, (sdb4 * sca2), (sdb5 * sca2), (sdb6 * sc9d.x)));
}
float2 f_stream__sEddy_0(in float scab, in float2 scac, in _sEddy_0 scad)
{
float4 scae = f_rnd4_uint(((uint_ctor(_uuSeed) * 7) + 31));
float scaf = f_skyTall();
float scb0 = (scab - scad._uc.x);
[branch] if ((scac.y > 1.5))
{
float scb1 = lerp(0.00850000046, 0.0120000001, scae.x);
float scb2 = (0.0450000018 * scaf);
float scb3 = (scac.x * lerp(0.0799999982, 0.170000002, scae.z));
return vec2_ctor(((scad._uc.y + (scb3 * scb0)) + (scb2 * sin(((scb0 * scb1) + (scae.y * 6.0))))), (scb3 + ((scb2 * scb1) * cos(((scb0 * scb1) + (scae.y * 6.0))))));
}
[branch] if ((scac.y > 0.5))
{
float scb4 = lerp(0.0164999999, 0.0215000007, scae.x);
float scb5 = {0.00620000018};
float scb6 = ((scb0 * scb4) + (0.949999988 * sin(((scb0 * scb5) + (scae.y * 6.0)))));
float scb7 = (scb4 + ((0.949999988 * scb5) * cos(((scb0 * scb5) + (scae.y * 6.0)))));
float scb8 = {0.00480000023};
float scb9 = (scaf * (0.0799999982 + (0.0350000001 * sin(((scb0 * scb8) + (scae.z * 6.0))))));
float scba = (((scaf * 0.0350000001) * scb8) * cos(((scb0 * scb8) + (scae.z * 6.0))));
return vec2_ctor((scad._uc.y + (scb9 * (0.349999994 - cos(scb6)))), ((scba * (0.349999994 - cos(scb6))) + ((scb9 * scb7) * sin(scb6))));
}
float scbb = (0.189999998 * scaf);
float scbc = lerp(0.0055999998, 0.00700000022, scae.x);
float scbd = ((scb0 * scbc) * scac.x);
return vec2_ctor(((scad._uc.y + (scbb * (0.349999994 - cos(scbd)))) + ((0.0500000007 * scaf) * sin(((scbd * 2.0999999) + (scae.y * 6.0))))), (scac.x * (((scbb * scbc) * sin(scbd)) + (((0.104999997 * scaf) * scbc) * cos(((scbd * 2.0999999) + (scae.y * 6.0)))))));
}
float3 f_opposite(in float3 scca)
{
float3 sdb7 = {0, 0, 0};
[branch] if ((scca.z > 0.0199999996))
{
(sdb7 = vec3_ctor((scca.x - 0.100000001), 0.0280000009, -0.075000003));
}
else
{
(sdb7 = vec3_ctor((scca.x + 0.0500000007), lerp(float2(0.075000003, 0.0949999988), float2(0.0399999991, 0.075000003), _uuNight)));
}
return sdb7;
}
float3 f_tone(in float3 sccc, in float sccd, in float scce)
{
float sccf = clamp((sccd * 5.0), 0.0, 1.0);
float scd0 = clamp(((-sccd) * 5.0), 0.0, 1.0);
float scd1 = (f_ramp_(-0.0250000004, -0.0549999997, sccc.y) * f_ramp_(-0.00999999978, 0.0299999993, sccc.z));
float scd2 = (f_ramp_(0.0149999997, 0.0599999987, sccc.z) * (1.0 - scd1));
float scd3 = max(1.0, (length(sccc.yz) / 0.074000001));
float2 scd4 = f_rot(sccc.yz, scce);
(scd4 += (sccf * float2(-0.00499999989, 0.0199999996)));
(scd4 = lerp(scd4, (float2(-0.0500000007, 0.0599999987) * scd3), ((0.550000012 * scd1) * sccf)));
(scd4 = lerp(scd4, lerp(((scd4 * 0.959999979) + float2(0.00999999978, -0.0260000005)), ((scd4 * 0.899999976) + float2(0.00600000005, 0.0)), scd2), scd0));
return vec3_ctor(clamp((sccc.x + sccd), 0.159999996, 0.954999983), scd4);
}
float3 f_arlesAir(in float3 scd6, in float3 scd7, in float scd8, in float scd9, in float scda, in float scdb)
{
[branch] if ((_uuNight > 0.5))
{
return f_tone(lerp(scd6, vec3_ctor((scd6.x + 0.119999997), -0.061999999, -0.00400000019), f_ramp_(0.0799999982, 0.899999976, scd9)), (scd8 * 0.0850000009), ((scdb - 0.5) * 0.349999994));
}
[branch] if ((scda < ((scd9 * 1.35000002) - 0.219999999)))
{
float3 sdb8 = {0, 0, 0};
[branch] if ((scdb < 0.239999995))
{
(sdb8 = vec3_ctor(((scd7.x - 0.129999995) + (0.0299999993 * scd8)), 0.0599999987, 0.119999997));
}
else
{
float3 sdb9 = {0, 0, 0};
[branch] if ((scdb > 0.839999974))
{
(sdb9 = vec3_ctor((scd7.x - 0.0199999996), -0.0399999991, 0.0949999988));
}
else
{
(sdb9 = f_tone(scd7, (scd8 * 0.0700000003), ((scdb - 0.5) * 0.400000006)));
}
(sdb8 = sdb9);
}
return sdb8;
}
[branch] if ((scda < ((scd9 * 1.89999998) - 0.159999996)))
{
return vec3_ctor((lerp(scd6.x, scd7.x, 0.449999988) + (0.0399999991 * scd8)), -0.0500000007, 0.0399999991);
}
[branch] if ((scdb > 0.985000014))
{
return vec3_ctor((scd6.x + 0.159999996), 0.0, 0.0450000018);
}
return f_tone(lerp(scd6, vec3_ctor((scd6.x + 0.0299999993), -0.0450000018, -0.0250000004), (scd9 * 0.800000012)), (scd8 * 0.0340000018), ((scdb - 0.5) * 0.349999994));
}
float3 f_airTone(in float3 scdd, in float scde, in float scdf, in float sce0, in float sce1)
{
float sce2 = _uuNight;
float sce3 = ((0.800000012 * scde) + (0.419999987 * (scdf - 0.300000012)));
float3 sdba = {0, 0, 0};
[branch] if ((sce3 < 0.0))
{
(sdba = lerp(scdd, _uuTube[0], min(((-sce3) * 1.14999998), 1.0)));
}
else
{
(sdba = lerp(scdd, _uuTube[1], min((sce3 * 0.949999988), 1.0)));
}
float3 sce4 = sdba;
float sce5 = ((1.0 - sce2) * f_ramp_(0.100000001, 0.550000012, ((0.550000012 * scdf) + (0.550000012 * sce0))));
float3 sdbb = {0, 0, 0};
[branch] if ((scde > -0.150000006))
{
(sdbb = lerp(_uuTube[1], _uuTube[2], f_ramp_(-0.150000006, 0.349999994, scde)));
}
else
{
(sdbb = _uuTube[3]);
}
(sce4 = lerp(sce4, sdbb, sce5));
[branch] if ((sce1 < (0.140000001 * scdf)))
{
(sce4 = lerp(_uuTube[4], sce4, 0.25));
}
else
{
[branch] if ((sce1 > 0.985000014))
{
(sce4 = _uuTube[5]);
}
}
return sce4;
}
float2 f_wind(in float2 sce7)
{
float2 sce8 = f_weather();
_sEddy_0 sce9[2] = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
f_skyEddies__sEddy_0__sEddy_0(sce8, sce9[0], sce9[1]);
float2 scea = f_stream__sEddy_0(sce7.x, sce8, sce9[0]);
float2 sceb = (float2(0.300000012, 0.0) + ((0.899999976 * exp((-f_power_((((sce7.y - scea.x) / f_skyTall()) / 0.200000003), 2.0)))) * f_unit_(vec2_ctor(1.0, scea.y))));
[branch] if ((sce8.y < 1.5))
{
{ [loop] for(int scec = {0}; (scec < 2); (scec++))
{
float2 sced = (sce7 - sce9[int_ctor(clamp(float_ctor_int(scec), 0.0, 1.0))]._uc);
float scee = (length(sced) + 0.00100000005);
(sceb += ((((1.60000002 * sce8.x) * exp((-f_power_((scee / sce9[int_ctor(clamp(float_ctor_int(scec), 0.0, 1.0))]._uR), 4.0)))) * vec2_ctor((-sced.y), sced.x)) / scee));
}
}
}
{ [loop] for(int scef = {0}; (scef < _uuLightCount); (scef++))
{
float2 scf0 = (sce7 - _uuLights[int_ctor(clamp(float_ctor_int(scef), 0.0, 11.0))].xy);
float scf1 = (length(scf0) + 0.00100000005);
(sceb += (((2.0 * exp((-f_power_((scf1 / ((_uuLights[int_ctor(clamp(float_ctor_int(scef), 0.0, 11.0))].z * 3.0) + 26.0)), 4.0)))) * vec2_ctor(scf0.y, (-scf0.x))) / scf1));
}
}
return (sceb / max(length(sceb), 1.0));
}
float f_missing__sField_0__sStroke_0(in _sField_0 scf3, inout _sStroke_0 scf4)
{
[branch] if ((scf3._udetail < 0.579999983))
{
return 0.0;
}
float2 scf5 = (clamp(scf3._up, float2(0.0, 0.0), float2(1000.0, 800.0)) / float2(1000.0, 800.0));
float2 scf6 = {0.00240000011, 0.00300000003};
float3 scf7 = f_toLab(gl_texture2DLod(_uuAlbedo, scf5, 2.29999995).xyz);
float3 scf8 = (f_toLab(gl_texture2DLod(_uuAlbedo, (scf5 + vec2_ctor(scf6.x, 0.0)), 0.0).xyz) - f_toLab(gl_texture2DLod(_uuAlbedo, (scf5 - vec2_ctor(scf6.x, 0.0)), 0.0).xyz));
float3 scf9 = (f_toLab(gl_texture2DLod(_uuAlbedo, (scf5 + vec2_ctor(0.0, scf6.y)), 0.0).xyz) - f_toLab(gl_texture2DLod(_uuAlbedo, (scf5 - vec2_ctor(0.0, scf6.y)), 0.0).xyz));
float scfa = dot(scf8, scf8);
float scfb = dot(scf9, scf9);
float scfc = dot(scf8, scf9);
[branch] if (((scfa + scfb) > 0.00120000006))
{
float2 scfd = f_half_((vec2_ctor((scfb - scfa), (-2.0 * scfc)) + 9.99999997e-07));
(scf4._uturn = (atan_emu(scfd.y, scfd.x) - atan_emu(scf3._udir.y, scf3._udir.x)));
(scf4._ufollow = 0.349999994);
}
else
{
(scf4._uturn = 0.0);
}
return (f_ramp_(0.0350000001, 0.109999999, length(((scf3._ulab - scf7) * float3(1.0, 1.5, 1.5)))) * f_ramp_(0.579999983, 0.660000026, scf3._udetail));
}
float4 f_tuft(in float2 scff, in bool sd00, inout float sd01)
{
float sdbc = {0};
[branch] if (sd00)
{
(sdbc = 9.0);
}
else
{
(sdbc = 7.5);
}
float sd02 = sdbc;
float sd03 = (_uuHorizon + 4.0);
float sd04 = max((800.0 - sd03), 1.0);
float sd05 = floor((sqrt((max((scff.y - sd03), 0.0) / sd04)) * sd02));
uint sd06 = (uint_ctor(abs(_uuSeed)) * 13);
(sd01 = 0.0);
{ [loop] for(int sd07 = {2}; (sd07 >= -1); (sd07--))
{
float sd08 = (sd05 + float_ctor_int(sd07));
[branch] if ((sd08 < 1.0))
{
continue;
}
float sd09 = ((((2.0 * sd08) + 1.0) / (sd02 * sd02)) * sd04);
float sd0a = (sd03 + ((((sd08 + 1.0) * (sd08 + 1.0)) / (sd02 * sd02)) * sd04));
float sd0b = (0.639999986 * sd09);
{ [loop] for(int sd0c = {-2}; (sd0c <= 2); (sd0c++))
{
float sd0d = (floor(((scff.x / sd0b) + (0.370000005 * sd08))) + float_ctor_int(sd0c));
float4 sd0e = f_rnd4_uint((((uint_ctor((sd0d + 60.0)) * 2311) + (uint_ctor(sd08) * 7919)) + sd06));
float sdbd = {0};
[branch] if (sd00)
{
(sdbd = (0.219999999 + 0.0));
}
else
{
(sdbd = (0.119999997 + 0.0));
}
[branch] if ((sd0e.w < sdbd))
{
continue;
}
float sdbe = {0};
[branch] if ((f_vnoise_uint(vec2_ctor(((sd0d * 0.189999998) + (sd08 * 5.69999981)), (sd08 * 1.29999995)), 71) < 0.5))
{
(sdbe = (1.0 + 0.0));
}
else
{
(sdbe = (-1.0 + 0.0));
}
float sd0f = sdbe;
float sdbf = {0};
[branch] if (sd00)
{
(sdbf = (1.04999995 + 0.0));
}
else
{
(sdbf = (0.949999988 + 0.0));
}
float sd10 = ((sd09 * sdbf) * (0.720000029 + (0.620000005 * sd0e.z)));
float2 sd11 = ((scff - vec2_ctor((((((sd0d + 0.5) - (0.370000005 * sd08)) + (0.800000012 * (sd0e.x - 0.5))) * sd0b) + ((sd0f * 0.5) * sd10)), (sd0a + ((0.200000003 * sd09) * (sd0e.y - 0.5))))) * float2(1.0, 0.800000012));
float sd12 = (length(sd11) + 0.00100000005);
float sd13 = atan_emu((-sd11.y), ((-sd0f) * sd11.x));
bool sdc2 = (sd12 > sd10);
[branch] if ((!sdc2))
{
(sdc2 = ((sd12 < (0.140000001 * sd10)) + false));
}
bool sdc1 = sdc2;
[branch] if ((!sdc1))
{
(sdc1 = ((sd13 < -0.0500000007) + false));
}
bool sdc0 = sdc1;
[branch] if ((!sdc0))
{
(sdc0 = ((sd13 > (1.54999995 + (0.699999988 * (sd0e.y - 0.5)))) + false));
}
[branch] if (sdc0)
{
continue;
}
(sd01 = ((sd0f / sd12) + 0.0));
return vec4_ctor(f_unit_(((sd0f * vec2_ctor((-sd11.y), sd11.x)) * float2(1.0, 1.25))), f_ramp_(0.349999994, 0.949999988, (sd12 / sd10)), sd0e.y);
}
}
}
}
return float4(0.0, 0.0, 0.0, -1.0);
}
float4 f_puff(in float2 sd15)
{
float2 sd17 = floor((sd15 / float2(47.0, 33.0)));
float2 sd18 = {1.0, 0.0};
float sd19 = {9.0};
float sd1a = {20.0};
float sd1b = {0.0};
{ [loop] for(int sd1c = {-1}; (sd1c <= 1); (sd1c++))
{
{ [loop] for(int sd1d = {-1}; (sd1d <= 1); (sd1d++))
{
float2 sd1e = (sd17 + vec2_ctor_int_int(sd1d, sd1c));
float4 sd1f = f_rnd4_uint((((uint_ctor((sd1e.x + 40.0)) * 3571) + (uint_ctor((sd1e.y + 40.0)) * 8821)) + (uint_ctor(abs(_uuSeed)) * 7)));
float2 sd20 = ((sd15 - (((sd1e + 0.5) + (0.600000024 * (sd1f.xy - 0.5))) * float2(47.0, 33.0))) * float2(1.0, 1.20000005));
float sd21 = (length(sd20) + 0.00100000005);
float sd22 = (sd21 / lerp(19.0, 32.0, sd1f.z));
float sdc3 = {0};
[branch] if ((sd1f.w < 0.5))
{
(sdc3 = (-1.0 + 0.0));
}
else
{
(sdc3 = (1.0 + 0.0));
}
float sd23 = sdc3;
[branch] if ((sd22 < sd19))
{
(sd19 = (sd22 + 0.0));
(sd1a = ((sd21 * sd23) + 0.0));
(sd18 = (f_unit_(((vec2_ctor((-sd20.y), sd20.x) * sd23) * float2(1.0, 0.829999983))) + float2(0.0, 0.0)));
(sd1b = ((sd20.y / sd21) + 0.0));
}
}
}
}
}
return vec4_ctor(sd18, sd1a, sd1b);
}
float3 f_leafGreen(in float3 sd25, in float sd26, in float sd27, in float sd28, in float sd29)
{
float2 sd2a = lerp(float2(-0.0340000018, 0.0199999996), float2(-0.0419999994, 0.0540000014), f_ramp_(-0.180000007, -0.0199999996, sd26));
(sd2a = lerp(sd2a, lerp(float2(-0.0280000009, 0.0659999996), float2(-0.0359999985, 0.100000001), sd27), f_ramp_(0.0, 0.140000001, sd26)));
return vec3_ctor(sd25.x, lerp(sd25.yz, f_rot(sd2a, (0.5 * sd28)), sd29));
}
void f_hand__sStroke_0__sField_0_float4_float4(inout _sStroke_0 sd2c, in _sField_0 sd2d, in float4 sd2e, in float4 sd2f)
{
int sd30 = sd2d._umat;
bool sd31 = (sd30 <= 3);
bool sdc4 = (sd30 == 5);
[branch] if ((!sdc4))
{
(sdc4 = (sd30 == 6));
}
bool sd32 = sdc4;
bool sdc5 = (sd30 >= 11);
[branch] if (sdc5)
{
(sdc5 = (sd30 <= 13));
}
bool sd33 = sdc5;
bool sdc6 = {false};
[branch] if (sdc6)
{
(sdc6 = (sd30 == 0));
}
bool sd34 = sdc6;
bool sdc7 = (sd30 == 5);
[branch] if ((!sdc7))
{
bool sdc8 = (sd30 == 10);
[branch] if (sdc8)
{
(sdc8 = (sd2d._udetail < 0.449999988));
}
(sdc7 = sdc8);
}
bool sd35 = sdc7;
[branch] if ((sd30 == 14))
{
(sd2d._udetail = 0.200000003);
}
[branch] if ((_uuPass == 2))
{
(sd2e.z *= 0.349999994);
}
bool sdca = (sd30 == 7);
[branch] if (sdca)
{
(sdca = (sd2d._udetail > 0.400000006));
}
bool sdc9 = sdca;
[branch] if (sdc9)
{
(sdc9 = (sd2d._udetail < 0.720000029));
}
bool sd36 = sdc9;
bool sdcb = sd36;
[branch] if (sdcb)
{
(sdcb = (sd2d._ubulge > 0.620000005));
}
bool sd37 = sdcb;
bool sdcc = sd36;
[branch] if (sdcc)
{
(sdcc = (abs((sd2d._ubulge - 0.5)) < 0.0299999993));
}
bool sd38 = sdcc;
bool sdcd = (sd30 == 7);
[branch] if (sdcd)
{
(sdcd = (sd2d._udetail < 0.239999995));
}
bool sd39 = sdcd;
bool sd3a = ((sd37 || sd38) || sd39);
bool sdce = (_uuPass == 3);
[branch] if (sdce)
{
(sdce = (!sd3a));
}
bool sd3b = sdce;
float sdcf = {0};
[branch] if (sd3a)
{
(sdcf = dot(sd2d._un.xy, float2(-0.419999987, -0.910000026)));
}
else
{
(sdcf = 0.0);
}
float sd3c = sdcf;
float sdd0 = {0};
[branch] if (sd3b)
{
(sdd0 = f_missing__sField_0__sStroke_0(sd2d, sd2c));
}
else
{
(sdd0 = 0.0);
}
float sd3d = sdd0;
bool sdd3 = sd3b;
[branch] if (sdd3)
{
(sdd3 = (sd3d < (0.0399999991 + (0.699999988 * sd2f.w))));
}
bool sdd2 = sdd3;
[branch] if ((!sdd2))
{
bool sdd4 = (_uuPass == 2);
[branch] if (sdd4)
{
float sdd5 = {0};
bool sdd6 = (sd30 == 9);
[branch] if ((!sdd6))
{
(sdd6 = (sd30 == 11));
}
[branch] if ((sdd6 || sd35))
{
(sdd5 = 0.140000001);
}
else
{
(sdd5 = 0.349999994);
}
(sdd4 = (sd2e.z > sdd5));
}
(sdd2 = sdd4);
}
bool sdd1 = sdd2;
[branch] if ((!sdd1))
{
bool sdd8 = ((_uuPass == 1) && sd35);
[branch] if (sdd8)
{
(sdd8 = (sd30 != 5));
}
bool sdd7 = sdd8;
[branch] if (sdd7)
{
(sdd7 = (sd2f.w > 0.5));
}
(sdd1 = sdd7);
}
[branch] if (sdd1)
{
(sd2c._udry = 1.0);
return;
}
float sd3e = clamp(((sd2d._up.y - _uuHorizon) / max((800.0 - _uuHorizon), 1.0)), 0.0, 1.0);
float sd3f = f_lit(sd2d._un);
float sdd9 = {0};
[branch] if (sd33)
{
(sdd9 = 0.219999999);
}
else
{
(sdd9 = 0.5);
}
float sd40 = (1.0 - (sdd9 * sd2d._udetail));
float3 sd41 = sd2d._ulab;
[branch] if (((sd30 == 11) && false))
{
(sd41 += float3(0.0, 0.0199999996, -0.0160000008));
}
bool sdda = sd34;
[branch] if (sdda)
{
(sdda = (sd41.z > 0.0799999982));
}
[branch] if (sdda)
{
(sd41.x -= 0.0199999996);
(sd41.yz *= 1.08000004);
}
float sddb = {0};
[branch] if ((sd30 == 11))
{
(sddb = 0.0900000036);
}
else
{
(sddb = 0.140000001);
}
(sd41.x += (sddb * sd3f));
float2 sddc = {0, 0};
[branch] if ((sd3f > 0.0))
{
(sddc = (float2(-0.00200000009, 0.0340000018) * sd3f));
}
else
{
(sddc = (float2(0.0299999993, 0.0399999991) * sd3f));
}
(sd41.yz += sddc);
float sd42 = {0.0};
float3 sd43 = sd41;
[branch] if ((sd30 <= 2))
{
{ [loop] for(int sd44 = {0}; (sd44 < _uuGlows); (sd44++))
{
float4 sd45 = _uuGlow[int_ctor(clamp(float_ctor_int(sd44), 0.0, 63.0))];
float sd46 = (length((sd2d._up - sd45.xy)) / sd45.z);
[branch] if ((sd46 < 1.89999998))
{
float sd47 = (sd45.w * exp((((-sd46) * sd46) * sd46)));
{
(sd41 = lerp(sd41, _uuGlowLab[int_ctor(clamp(float_ctor_int(sd44), 0.0, 63.0))], sd47));
}
(sd42 = max(sd42, sd47));
}
}
}
}
float sd48 = f_comb_uint(sd2d._up, 34.0, 24.0, 9);
float sd49 = (f_vnoise_uint((sd2d._up / float2(120.0, 80.0)), 17) - 0.5);
float sd4a = (scc2[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))] * ((1.60000002 * sd49) + (1.5 * (sd2f.y - 0.5))));
float2 sddd = {0, 0};
[branch] if (sd32)
{
(sddd = (float2(52.0, 30.0) * (0.550000012 + (0.600000024 * sd3e))));
}
else
{
float2 sdde = {0, 0};
[branch] if ((sd30 == 7))
{
(sdde = float2(22.0, 26.0));
}
else
{
float2 sddf = {0, 0};
[branch] if ((sd30 == 11))
{
(sddf = float2(24.0, 20.0));
}
else
{
(sddf = float2(40.0, 26.0));
}
(sdde = sddf);
}
(sddd = sdde);
}
float4 sd4b = f_brushful_uint(sd2d._up, sddd, sd2f.xy, 41);
[branch] if (sd32)
{
float sd4c = length(sd41.yz);
float sd4d = (1.0 - _uuNight);
float sd4e = f_ramp_(-0.0149999997, -0.0450000018, sd41.y);
float sd4f = (f_ramp_(0.0599999987, 0.0900000036, sd41.z) * f_ramp_(-0.0299999993, 0.0, sd41.y));
(sd41.x += ((0.0500000007 * sd4f) * sd4d));
(sd41.yz = (f_rot(sd41.yz, ((0.159999996 * sd4e) * sd4d)) * (1.0 + (((0.379999995 * sd4d) * max(sd4e, sd4f)) * f_ramp_(0.150000006, 0.0900000036, sd4c)))));
(sd4a = ((sd4a * (1.0 - (0.75 * sd4f))) + (0.0500000007 * sd4f)));
}
[branch] if ((sd30 == 13))
{
float sd50 = length(sd41.yz);
(sd41.x -= 0.0149999997);
(sd41.yz *= (1.0 + (((0.319999993 * (1.0 - (0.699999988 * _uuNight))) * f_ramp_(0.0299999993, 0.0700000003, sd50)) * f_ramp_(0.159999996, 0.100000001, sd50))));
}
bool sde1 = sd33;
[branch] if (sde1)
{
(sde1 = (sd30 != 11));
}
bool sde0 = sde1;
[branch] if ((!sde0))
{
(sde0 = (sd30 == 10));
}
[branch] if (sde0)
{
float sde2 = {0};
[branch] if ((sd30 == 13))
{
(sde2 = 0.850000024);
}
else
{
float sde3 = {0};
[branch] if (sd35)
{
(sde3 = 0.300000012);
}
else
{
(sde3 = 0.400000006);
}
(sde2 = sde3);
}
(sd4a += ((sde2 * (sd4b.w - 0.449999988)) * f_ramp_(0.0199999996, 0.0599999987, length(sd41.yz))));
}
[branch] if (sd34)
{
(sd4a *= 0.300000012);
}
float4 sd51 = {0.0, 0.0, 0.0, -1.0};
float sd52 = {0.0};
bool sd53 = (sd41.y < -0.0299999993);
bool sde5 = ((sd30 == 6) && true);
[branch] if (sde5)
{
(sde5 = (!sd53));
}
bool sde4 = sde5;
[branch] if (sde4)
{
(sde4 = (sd41.z > 0.075000003));
}
bool sd54 = sde4;
bool sdea = (sd30 == 6);
[branch] if (sdea)
{
(sdea = (sd2d._udetail < 0.620000005));
}
bool sde9 = (sdea && true);
[branch] if (sde9)
{
(sde9 = (_uuNight < 0.5));
}
bool sde8 = sde9;
[branch] if (sde8)
{
(sde8 = (_uuPass != 3));
}
bool sde7 = sde8;
[branch] if (sde7)
{
bool sdeb = sd53;
[branch] if ((!sdeb))
{
(sdeb = (sd41.z > 0.075000003));
}
(sde7 = sdeb);
}
bool sde6 = sde7;
[branch] if (sde6)
{
(sde6 = (f_vnoise_uint(((sd2d._up / float2(230.0, 90.0)) + _uuSeed), 72) > (0.660000026 - (0.5 * sd3e))));
}
[branch] if (sde6)
{
(sd51 = f_tuft(sd2d._up, (!sd53), sd52));
}
float sd55 = {0.0};
float sd56 = {0.0};
[branch] if (sd3a)
{
float sd57 = f_vnoise_uint(((sd2d._up / float2(62.0, 52.0)) + _uuSeed), 78);
(sd4a += (0.75 * (sd57 - 0.5)));
float sdec = {0};
[branch] if (sd39)
{
(sdec = 0.0);
}
else
{
(sdec = f_ramp_(0.579999983, 0.779999971, sd57));
}
(sd56 = sdec);
float sded = {0};
[branch] if (sd39)
{
(sded = 0.449999988);
}
else
{
float sdee = {0};
[branch] if (sd38)
{
(sdee = 0.419999987);
}
else
{
(sdee = 0.75);
}
(sded = sdee);
}
(sd55 = (((sded * f_ramp_(-0.0149999997, -0.0350000001, sd41.y)) * f_ramp_(-0.0199999996, 0.0120000001, sd41.z)) * (1.0 - (0.5 * _uuNight))));
(sd41.x -= (0.075000003 * sd55));
}
float sdef = {0};
[branch] if (((sd30 == 1) && true))
{
(sdef = f_ramp_(0.699999988, 0.790000021, _uuTube[0].x));
}
else
{
(sdef = 0.0);
}
float sd58 = sdef;
bool sdf2 = (sd30 == 2);
[branch] if (sdf2)
{
(sdf2 = (_uuNight < 0.5));
}
bool sdf1 = (sdf2 && true);
[branch] if (sdf1)
{
(sdf1 = (length(sd41.yz) < 0.0599999987));
}
bool sdf0 = sdf1;
[branch] if (sdf0)
{
(sdf0 = (sd41.x > 0.579999983));
}
bool sd59 = sdf0;
bool sd5a = (sd51.w >= 0.0);
[branch] if (sd5a)
{
float sdf3 = {0};
[branch] if (sd53)
{
(sdf3 = 0.75);
}
else
{
(sdf3 = 0.349999994);
}
(sd4a += (sdf3 * (sd51.w - 0.5)));
(sd41.x += (0.0500000007 * (frac((sd51.w * 7.0)) - 0.5)));
}
bool sdf4 = (sd30 != 7);
[branch] if ((!sdf4))
{
(sdf4 = (_uuPass == 0));
}
(sd2c._uclip = sdf4);
[branch] if ((_uuPass != 3))
{
(sd2c._uturn = (((sd2f.x - 0.5) * 2.0) * scc0[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))]));
}
(sd2c._ubend = (scc3[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))] * ((1.5 * ((sd4b.z * 2.0) - 1.0)) + (0.699999988 * (sd2e.w - 0.5)))));
[branch] if ((_uuPass == 0))
{
float sdf5 = {0};
[branch] if (sd34)
{
(sdf5 = 0.0199999996);
}
else
{
float sdf6 = {0};
[branch] if (sd35)
{
(sdf6 = 0.0599999987);
}
else
{
(sdf6 = scc1[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))]);
}
(sdf5 = sdf6);
}
float sdf7 = {0};
[branch] if ((sd30 == 7))
{
(sdf7 = 0.129999995);
}
else
{
float sdf8 = {0};
[branch] if ((sd30 == 9))
{
(sdf8 = 0.0299999993);
}
else
{
float sdf9 = {0};
[branch] if (sd34)
{
(sdf9 = 0.00800000038);
}
else
{
float sdfa = {0};
[branch] if (sd35)
{
(sdfa = (0.0149999997 - (0.100000001 * (sd4b.x - 0.5))));
}
else
{
float sdfb = {0};
[branch] if (sd32)
{
(sdfb = (0.0299999993 - (0.100000001 * (sd4b.x - 0.5))));
}
else
{
(sdfb = 0.0549999997);
}
(sdfa = sdfb);
}
(sdf9 = sdfa);
}
(sdf8 = sdf9);
}
(sdf7 = sdf8);
}
float sd5b = ((sdf5 * ((0.899999976 * sd48) + (0.899999976 * (sd2f.z - 0.5)))) - sdf7);
[branch] if (sd35)
{
float sdfc = {0};
[branch] if ((sd30 == 5))
{
(sdfc = 1.10000002);
}
else
{
(sdfc = 0.400000006);
}
(sd4a += (sdfc * (sd4b.w - 0.5)));
}
float3 sdfd = {0, 0, 0};
[branch] if (((sd30 == 1) && false))
{
(sdfd = f_arlesAir(sd41, sd43, (sd5b * 10.0), sd42, sd2e.w, sd2e.z));
}
else
{
float3 sdfe = {0, 0, 0};
[branch] if ((sd30 == 1))
{
(sdfe = lerp(f_airTone(sd41, (sd5b * 6.0), (sd2d._uair * 0.699999988), sd48, 0.5), f_tone(sd41, (sd5b * 0.699999988), sd4a), max(sd58, f_ramp_(0.0500000007, 0.5, sd42))));
}
else
{
(sdfe = f_tone(sd41, sd5b, sd4a));
}
(sdfd = sdfe);
}
(sd2c._ulab = sdfd);
[branch] if (sd5a)
{
float sdff = {0};
[branch] if (sd53)
{
(sdff = -0.209999993);
}
else
{
(sdff = -0.0900000036);
}
float se00 = {0};
[branch] if (sd53)
{
(se00 = 0.449999988);
}
else
{
(se00 = -0.300000012);
}
(sd2c._ulab = f_tone(sd41, (sdff * (1.0 - sd51.z)), (sd4a + (se00 * (1.0 - sd51.z)))));
}
[branch] if (sd54)
{
(sd2c._ulab = vec3_ctor((sd2c._ulab.x + 0.00499999989), (sd2c._ulab.yz * 0.879999995)));
}
[branch] if (sd59)
{
(sd2c._ulab = lerp(_uuTube[2], _uuTube[3], (0.180000007 + (0.219999999 * sd48))));
(sd2c._ulab.x -= (0.0199999996 - (0.0299999993 * (sd2f.z - 0.5))));
}
[branch] if (sd3a)
{
float sd5c = ((-0.170000002 + (0.0700000003 * sd3c)) + (0.0500000007 * (sd2f.z - 0.5)));
(sd2c._ulab = f_leafGreen(f_tone(sd41, sd5c, sd4a), sd5c, sd56, sd4a, sd55));
}
[branch] if ((sd30 == 11))
{
(sd2c._ulab = lerp(sd2c._ulab, vec3_ctor((sd41.x - 0.0599999987), -0.0399999991, 0.0659999996), 0.550000012));
}
(sd2c._ulab2 = sd2c._ulab);
float se01 = {0};
[branch] if (sd34)
{
(se01 = 0.0120000001);
}
else
{
float se02 = {0};
[branch] if (sd31)
{
(se02 = (0.0450000018 - (0.0350000001 * sd58)));
}
else
{
(se02 = 0.0700000003);
}
(se01 = se02);
}
(sd2c._ulab2.x -= se01);
float se03 = {0};
[branch] if (sd31)
{
(se03 = (0.419999987 - (0.25999999 * sd58)));
}
else
{
(se03 = 0.699999988);
}
(sd2c._uheight = se03);
float se04 = {0};
[branch] if (sd54)
{
(se04 = 0.239999995);
}
else
{
(se04 = 0.0700000003);
}
(sd2c._udry = (0.00999999978 + (se04 * sd2e.z)));
(sd2c._usoft = 0.25999999);
(sd2c._uwet = 0.5);
(sd2c._ufoot = f_pick_int2(int2(0, 6), sd2f.y));
[branch] if (sd34)
{
(sd2c._ufoot = f_pick_int2(int2(19, 3), sd2f.y));
(sd2c._udry = 0.0);
(sd2c._usoft = 0.119999997);
(sd2c._uheight = 0.300000012);
}
float se05 = {0};
[branch] if (sd35)
{
(se05 = 1.89999998);
}
else
{
float se06 = {0};
[branch] if (sd32)
{
(se06 = 1.29999995);
}
else
{
(se06 = 1.0);
}
(se05 = se06);
}
(sd2c._uwid *= (lerp(1.0, sd40, 0.699999988) * se05));
float se07 = {0};
[branch] if (sd35)
{
(se07 = 1.25);
}
else
{
(se07 = 1.0);
}
(sd2c._ulen *= ((lerp(1.0, sd40, 0.699999988) * (0.699999988 + (0.5 * sd2e.w))) * se07));
return;
}
(sd2c._ulen = (((scbe[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))] * _uuZoom) * sd40) * ((0.620000005 + ((0.800000012 * sd2e.z) * sd2e.z)) + (0.25 * sd2f.y))));
(sd2c._uwid = (((scbf[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))] * _uuZoom) * lerp(1.0, sd40, 0.699999988)) * (0.660000026 + (0.680000007 * sd2e.w))));
[branch] if ((sd30 <= 2))
{
float se08 = {0};
[branch] if ((sd30 == 0))
{
(se08 = 0.449999988);
}
else
{
(se08 = 1.0);
}
float sd5d = ((f_ramp_(0.300000012, 0.850000024, sd2d._uconf) * (1.0 - f_ramp_(0.0399999991, 0.25, sd42))) * se08);
(sd2c._ulen *= (1.0 - (0.449999988 * sd5d)));
(sd2c._uturn += (((frac((sd2f.z * 7.30000019)) - 0.5) * 1.5) * sd5d));
(sd2c._ufollow = (1.0 - (0.699999988 * sd5d)));
}
bool se0a = (sd30 == 5);
[branch] if (se0a)
{
(se0a = (_uuPass == 1));
}
bool se09 = se0a;
[branch] if (se09)
{
(se09 = (sd2f.w > 0.419999987));
}
bool sd5e = se09;
[branch] if (sd35)
{
float se0b = {0};
[branch] if (sd5e)
{
(se0b = 1.60000002);
}
else
{
float se0c = {0};
[branch] if ((sd30 == 5))
{
(se0c = 1.0);
}
else
{
(se0c = 1.14999998);
}
(se0b = se0c);
}
(sd2c._ulen *= se0b);
float se0d = {0};
[branch] if (sd5e)
{
(se0d = 2.4000001);
}
else
{
float se0e = {0};
[branch] if ((sd30 == 5))
{
(se0e = 1.14999998);
}
else
{
(se0e = 1.5);
}
(se0d = se0e);
}
(sd2c._uwid *= se0d);
}
[branch] if (sd32)
{
(sd2c._ulen *= ((0.620000005 + (0.649999976 * sd3e)) * 1.0));
(sd2c._uwid *= (0.74000001 + (0.460000008 * sd3e)));
(sd2c._ubend *= (1.0 + (1.29999995 * sd3e)));
float se0f = {0};
[branch] if (sd54)
{
(se0f = (2.79999995 * (sd2f.x - 0.5)));
}
else
{
(se0f = 0.0);
}
(sd2c._uturn += (((sd4b.y - 0.5) * (0.349999994 + (0.5 * sd3e))) + se0f));
[branch] if (sd54)
{
(sd2c._ulen *= 1.10000002);
(sd2c._uwid *= 1.14999998);
}
}
[branch] if (sd5a)
{
float se10 = {0};
[branch] if (sd53)
{
(se10 = clamp((0.949999988 / abs(sd52)), 13.0, 36.0));
}
else
{
(se10 = clamp((0.74000001 / abs(sd52)), 12.0, 27.0));
}
(sd2c._ulen = (se10 * (0.75 + (0.449999988 * sd2e.z))));
float se11 = {0};
[branch] if (sd53)
{
(se11 = 1.08000004);
}
else
{
(se11 = 0.920000017);
}
(sd2c._uwid *= se11);
float se12 = {0};
[branch] if (sd53)
{
(se12 = 1.0);
}
else
{
(se12 = 1.29999995);
}
(sd2c._ubend = ((sd52 * sd2c._ulen) * se12));
(sd2c._ufollow = 0.0);
float se13 = {0};
[branch] if (sd53)
{
(se13 = 0.239999995);
}
else
{
(se13 = 1.20000005);
}
(sd2c._uturn = ((atan_emu(sd51.y, sd51.x) - atan_emu(sd2d._udir.y, sd2d._udir.x)) + ((sd2f.x - 0.5) * se13)));
}
[branch] if (sd39)
{
float sd5f = f_ramp_(0.219999999, 0.550000012, abs(sd2d._un.x));
(sd2c._ulen = (lerp(15.0, 31.0, sd2e.z) * _uuZoom));
(sd2c._uwid = (lerp(3.79999995, 6.19999981, sd2e.w) * _uuZoom));
(sd2c._ufollow = (1.0 - (0.600000024 * sd5f)));
(sd2c._uturn = (((sd2f.x - 0.5) * 0.340000004) + ((sd5f * sign(sd2d._un.x)) * (0.100000001 + (0.340000004 * sd2f.y)))));
(sd2c._ubend = ((-0.449999988 * sd5f) * sign(sd2d._un.x)));
}
else
{
[branch] if (sd38)
{
float2 sd60 = f_unit_(vec2_ctor((1.25 * sd2d._un.x), (0.620000005 + (0.25 * sd2d._un.y))));
(sd2c._ulen = (lerp(12.0, 21.0, sd2e.z) * _uuZoom));
(sd2c._uwid = (lerp(4.19999981, 6.4000001, sd2e.w) * _uuZoom));
(sd2c._ufollow = 0.0);
(sd2c._ubend = (-0.5 * sd2d._un.x));
(sd2c._uturn = ((atan_emu(sd60.y, sd60.x) - atan_emu(sd2d._udir.y, sd2d._udir.x)) + ((sd2f.x - 0.5) * 0.5)));
}
else
{
[branch] if (sd37)
{
float2 sd61 = f_unit_(vec2_ctor((1.10000002 * sd2d._un.x), ((0.449999988 * sd2d._un.y) - 0.620000005)));
float se14 = {0};
[branch] if ((_uuPass == 3))
{
(se14 = 17.0);
}
else
{
(se14 = 20.0);
}
(sd2c._ulen = (lerp(12.0, se14, sd2e.z) * _uuZoom));
float se15 = {0};
[branch] if ((_uuPass == 3))
{
(se15 = 7.0);
}
else
{
(se15 = 8.0);
}
(sd2c._uwid = (lerp(5.4000001, se15, sd2e.w) * _uuZoom));
(sd2c._ufollow = 0.0);
(sd2c._ubend = ((0.649999976 * sd2d._un.x) + (0.300000012 * (sd2f.y - 0.5))));
(sd2c._uturn = ((atan_emu(sd61.y, sd61.x) - atan_emu(sd2d._udir.y, sd2d._udir.x)) + ((sd2f.x - 0.5) * 0.5)));
}
}
}
bool se16 = {false};
[branch] if (se16)
{
(se16 = (sd30 == 9));
}
[branch] if (se16)
{
(sd2c._ulen *= 1.35000002);
(sd2c._uwid *= 1.25);
}
bool se17 = {false};
[branch] if (se17)
{
(se17 = (sd30 <= 1));
}
[branch] if (se17)
{
(sd2c._ulen *= 0.620000005);
(sd2c._uwid *= 1.25);
[branch] if ((sd30 == 1))
{
(sd2c._ulen = lerp(sd2c._ulen, (24.0 * _uuZoom), sd42));
(sd2c._uwid = lerp(sd2c._uwid, (6.4000001 * _uuZoom), sd42));
}
}
[branch] if (sd34)
{
bool se18 = (_uuPass == 2);
[branch] if ((!se18))
{
(se18 = (sd2f.w < 0.360000014));
}
[branch] if (se18)
{
(sd2c._udry = 1.0);
return;
}
bool sd62 = (((0.550000012 * sd4b.y) + (0.449999988 * sd2e.x)) < 0.620000005);
(sd2c._ulen = (lerp(24.0, 44.0, sd2e.z) * _uuZoom));
(sd2c._uwid = (lerp(11.0, 16.5, sd2e.w) * _uuZoom));
(sd2c._ufollow = (sd2c._ubend = 0.0));
float se19 = {0};
[branch] if (sd62)
{
(se19 = 1.57079637);
}
else
{
(se19 = 0.0);
}
(sd2c._uturn = ((se19 - atan_emu(sd2d._udir.y, sd2d._udir.x)) + ((sd2f.x - 0.5) * 0.300000012)));
}
float se1a = {0};
[branch] if (sd34)
{
(se1a = f_pick_int2(int2(19, 3), sd2f.y));
}
else
{
float se1b = {0};
[branch] if ((sd2c._ulen < (13.0 * _uuZoom)))
{
(se1b = f_pick_int2(int2(6, 3), sd2f.y));
}
else
{
float se1c = {0};
bool se1f = (sd30 == 2);
[branch] if ((!se1f))
{
(se1f = (sd30 == 3));
}
bool se1e = se1f;
[branch] if ((!se1e))
{
(se1e = (sd30 == 6));
}
bool se1d = se1e;
[branch] if ((!se1d))
{
(se1d = (sd30 == 7));
}
[branch] if (se1d)
{
(se1c = f_pick_int2(int2(14, 5), sd2f.y));
}
else
{
(se1c = f_pick_int2(int2(0, 6), sd2f.y));
}
(se1b = se1c);
}
(se1a = se1b);
}
(sd2c._ufoot = se1a);
float sd63 = f_comb_uint(sd2d._up, 6.80000019, 11.0, 3);
float se20 = {0};
bool se21 = sd31;
[branch] if ((!se21))
{
(se21 = (sd30 == 4));
}
[branch] if (se21)
{
(se20 = (((0.800000012 * sd63) + (0.319999993 * sd48)) + (0.239999995 * ((sd2f.z * 2.0) - 1.0))));
}
else
{
(se20 = ((((0.400000006 * sd63) + (0.25999999 * sd48)) + (0.519999981 * ((sd4b.x * 2.0) - 1.0))) + (0.180000007 * ((sd2f.z * 2.0) - 1.0))));
}
float sd64 = se20;
bool sd65 = (_uuPass == 2);
[branch] if (sd65)
{
float se22 = {0};
float se23 = {0};
bool se24 = sd31;
[branch] if ((!se24))
{
(se24 = (sd30 == 4));
}
[branch] if (se24)
{
(se23 = sd2f.z);
}
else
{
(se23 = ((0.699999988 * sd4b.y) + (0.300000012 * sd2f.z)));
}
[branch] if (((se23 + (0.379999995 * sd63)) < 0.5))
{
(se22 = -1.0);
}
else
{
(se22 = 1.0);
}
(sd64 = ((se22 * (0.850000024 + (0.400000006 * sd2e.w))) + (0.300000012 * sd63)));
(sd2c._ulen *= 1.20000005);
(sd2c._uwid *= 0.800000012);
}
[branch] if (sd5a)
{
float se25 = {0};
[branch] if (sd53)
{
(se25 = -1.89999998);
}
else
{
(se25 = -0.899999976);
}
float se26 = {0};
[branch] if (sd53)
{
(se26 = 0.550000012);
}
else
{
(se26 = 0.850000024);
}
(sd64 = ((lerp(se25, se26, sd51.z) + (0.449999988 * ((sd2f.z * 2.0) - 1.0))) + (0.25 * sd63)));
float se27 = {0};
[branch] if (sd53)
{
(se27 = ((0.449999988 * (1.0 - sd51.z)) + (0.300000012 * (sd4b.y - 0.5))));
}
else
{
(se27 = (0.159999996 * (sd4b.y - 0.5)));
}
(sd4a += se27);
bool se28 = (!sd53);
[branch] if (se28)
{
(se28 = (sd51.z > 0.930000007));
}
[branch] if (se28)
{
(sd64 = -0.949999988);
(sd4a = -0.150000006);
(sd2c._uwid *= 0.800000012);
(sd2c._ulen *= 1.29999995);
(sd2c._ubend *= 1.29999995);
}
}
[branch] if (sd54)
{
float se29 = {0};
[branch] if (sd65)
{
(se29 = 0.699999988);
}
else
{
(se29 = 0.850000024);
}
(sd64 *= se29);
}
[branch] if (sd3a)
{
float se2a = {0};
[branch] if (sd39)
{
(se2a = (0.419999987 - (1.04999995 * f_ramp_(0.119999997, 0.5, abs(sd2d._un.x)))));
}
else
{
(se2a = ((0.949999988 * sd3c) - 0.119999997));
}
(sd64 = ((se2a + (0.5 * ((sd4b.x * 2.0) - 1.0))) + (0.449999988 * ((sd2f.z * 2.0) - 1.0))));
(sd2c._uwid = min(sd2c._uwid, (8.39999962 * _uuZoom)));
}
[branch] if (((sd30 == 1) && false))
{
(sd2c._ulab = f_arlesAir(sd41, sd43, sd64, sd42, sd2e.w, sd2e.z));
(sd2c._ulab2 = f_arlesAir(sd41, sd43, (sd64 + ((sd2f.y - 0.400000006) * 0.899999976)), sd42, sd2e.w, 0.5));
(sd2c._uheight *= 1.14999998);
}
else
{
[branch] if ((sd30 == 1))
{
(sd64 *= (1.0 - (0.75 * sd42)));
float sd66 = lerp(sd2d._uair, 0.349999994, sd42);
(sd2c._ulab = f_airTone(sd41, sd64, sd66, sd48, sd2f.x));
(sd2c._ulab2 = f_airTone(sd41, (sd64 + ((sd2f.y - 0.400000006) * 0.800000012)), sd66, sd48, 0.5));
[branch] if ((sd42 > 0.0))
{
float sd67 = f_ramp_(0.0500000007, 0.600000024, sd42);
(sd2c._ulab = lerp(sd2c._ulab, f_tone(sd41, (sd64 * 0.0700000003), ((sd2f.y - 0.5) * 0.699999988)), sd67));
(sd2c._ulab2 = lerp(sd2c._ulab2, f_tone(sd41, ((sd64 * 0.0700000003) + 0.0500000007), ((sd2f.x - 0.5) * 0.699999988)), sd67));
}
}
else
{
[branch] if (sd59)
{
float sd68 = ((((0.720000029 + (2.4000001 * (sd41.x - 0.769999981))) + (0.899999976 * sd3f)) + (0.899999976 * (sd4b.x - 0.5))) + (0.219999999 * sd64));
float4 sd69 = f_puff(sd2d._up);
float sd6a = max(abs(sd69.z), 9.0);
float sd6b = (0.5 * sd2c._uturn);
(sd68 -= ((0.340000004 * f_ramp_(0.349999994, 0.949999988, sd69.w)) * f_ramp_(9.0, 20.0, abs(sd69.z))));
float3 se2b = {0, 0, 0};
[branch] if ((sd68 > 0.560000002))
{
(se2b = _uuTube[2]);
}
else
{
float3 se2c = {0, 0, 0};
[branch] if ((sd68 > 0.280000001))
{
float se2d = {0};
[branch] if ((sd4b.y < 0.600000024))
{
(se2d = 0.25);
}
else
{
(se2d = 0.449999988);
}
(se2c = lerp(_uuTube[2], _uuTube[1], se2d));
}
else
{
float3 se2e = {0, 0, 0};
[branch] if ((sd4b.y < 0.699999988))
{
(se2e = _uuTube[3]);
}
else
{
(se2e = _uuTube[1]);
}
(se2c = lerp(_uuTube[2], se2e, 0.620000005));
}
(se2b = se2c);
}
float3 sd6c = se2b;
(sd6c.x -= 0.0299999993);
(sd2c._ulab = lerp(sd6c, sd41, 0.0599999987));
(sd2c._ulab.x += (0.0299999993 * (sd2f.z - 0.5)));
(sd2c._ulab2 = (sd2c._ulab + vec3_ctor((0.0500000007 * (sd2f.y - 0.400000006)), 0.0, 0.0)));
(sd2c._uwid = (lerp(9.5, 15.5, sd2e.w) * _uuZoom));
(sd2c._ulen = ((clamp((1.70000005 * sd6a), 20.0, 46.0) * (0.75 + (0.5 * sd2e.z))) * _uuZoom));
(sd2c._uturn = ((atan_emu(sd69.y, sd69.x) - atan_emu(sd2d._udir.y, sd2d._udir.x)) + (0.400000006 * (sd2f.x - 0.5))));
(sd2c._ufollow = 0.0);
(sd2c._ubend = (clamp((sd2c._ulen / sd6a), 0.0, 1.89999998) * sign(sd69.z)));
float2 sd6d = ((f_rot(sd2d._udir, sd2c._uturn) * 0.5) * sd2c._ulen);
bool se2f = (abs(((f_idAt((sd2d._up + sd6d)).x * 255.0) - 2.0)) > 0.5);
[branch] if ((!se2f))
{
(se2f = (abs(((f_idAt((sd2d._up - sd6d)).x * 255.0) - 2.0)) > 0.5));
}
[branch] if (se2f)
{
(sd2c._uturn = sd6b);
(sd2c._ufollow = 1.0);
(sd2c._ubend = (1.39999998 * (sd4b.z - 0.5)));
(sd2c._ulen = min(sd2c._ulen, (26.0 * _uuZoom)));
}
}
else
{
[branch] if (sd34)
{
(sd2c._ulab = f_tone(sd41, ((0.0109999999 * ((sd2f.z * 2.0) - 1.0)) + (0.0199999996 * sd49)), ((0.119999997 * (sd2e.w - 0.5)) + (0.180000007 * sd49))));
(sd2c._ulab2 = f_tone(sd2c._ulab, 0.0120000001, 0.0));
}
else
{
[branch] if ((sd30 == 0))
{
float sd6e = (((sd64 * 0.0700000003) * 1.35000002) + (0.0700000003 * (sd2d._uair - 0.400000006)));
(sd2c._ulab = f_tone(sd41, sd6e, sd4a));
(sd2c._ulab2 = f_tone(sd41, (sd6e + ((sd2f.y - 0.449999988) * 0.100000001)), sd4a));
bool se30 = (sd64 < -0.449999988);
[branch] if (se30)
{
(se30 = (sd2f.x < 0.449999988));
}
[branch] if (se30)
{
(sd2c._ulab = lerp((sd41 + float3(-0.129999995, 0.00999999978, -0.0500000007)), _uuTube[0], 0.349999994));
(sd2c._ulab2 = sd41);
(sd2c._uwid *= 0.720000029);
(sd2c._ulen *= 1.14999998);
}
}
else
{
[branch] if ((sd30 == 11))
{
float sd6f = ((sd64 * 0.0460000001) + (0.0500000007 * sd3f));
float sd70 = ((((((3.4000001 * (sd41.x - 0.745000005)) + (0.699999988 * sd3f)) + (0.119999997 * sd64)) + (0.300000012 * sd48)) + (0.899999976 * (sd4b.w - 0.5))) + (0.200000003 * (sd2f.x - 0.5)));
float sd71 = (0.550000012 - (0.200000003 * f_ramp_(0.850000024, 1.0, sd2d._udetail)));
(sd2c._ulab = f_tone(sd41, sd6f, sd4a));
(sd2c._ulab2 = f_tone(sd41, (sd6f + ((sd2f.y - 0.400000006) * 0.100000001)), (sd4a * 0.5)));
bool sd72 = (sd4b.y < 0.219999999);
float3 se31 = {0, 0, 0};
[branch] if ((sd70 > 0.340000004))
{
(se31 = vec3_ctor(min((sd41.x + 0.0799999982), 0.930000007), -0.0199999996, 0.0780000016));
}
else
{
float3 se32 = {0, 0, 0};
[branch] if ((sd70 > 0.0399999991))
{
float3 se33 = {0, 0, 0};
[branch] if ((sd4b.y > 0.449999988))
{
(se33 = vec3_ctor((sd41.x - 0.0199999996), 0.0260000005, 0.0920000002));
}
else
{
(se33 = vec3_ctor((sd41.x - 0.0199999996), 0.0500000007, 0.0599999987));
}
(se32 = se33);
}
else
{
float3 se34 = {0, 0, 0};
[branch] if ((sd70 > -0.419999987))
{
(se34 = vec3_ctor((sd41.x - 0.0399999991), -0.0480000004, 0.0759999976));
}
else
{
float3 se35 = {0, 0, 0};
[branch] if (sd72)
{
(se35 = vec3_ctor((sd41.x - 0.100000001), 0.0500000007, 0.075000003));
}
else
{
(se35 = vec3_ctor((sd41.x - 0.0700000003), -0.0480000004, 0.0599999987));
}
(se34 = se35);
}
(se32 = se34);
}
(se31 = se32);
}
float3 sd73 = se31;
bool se37 = (sd2d._udetail > 0.74000001);
[branch] if (se37)
{
(se37 = (sd4b.z < 0.340000004));
}
bool se36 = se37;
[branch] if (se36)
{
(se36 = (sd70 < 0.340000004));
}
[branch] if (se36)
{
(sd73 = vec3_ctor((sd41.x - 0.0500000007), -0.0520000011, 0.0219999999));
(sd64 = 1.0);
}
bool se38 = (abs(sd64) > 0.119999997);
[branch] if ((!se38))
{
(se38 = (sd70 < -0.419999987));
}
[branch] if (se38)
{
(sd2c._ulab = lerp(sd2c._ulab, sd73, sd71));
}
}
else
{
[branch] if (sd3a)
{
float sd74 = (sd64 * 0.180000007);
(sd2c._ulab = f_leafGreen(f_tone(sd41, sd74, sd4a), sd74, sd56, sd4a, sd55));
(sd2c._ulab2 = (sd2c._ulab + vec3_ctor(((sd2f.y - 0.349999994) * 0.0799999982), 0.0, 0.00600000005)));
}
else
{
float se39 = {0};
bool se3a = sd35;
[branch] if (se3a)
{
(se3a = (sd30 == 10));
}
[branch] if (se3a)
{
(se39 = 0.75);
}
else
{
float se3b = {0};
[branch] if (sd5e)
{
(se3b = 0.800000012);
}
else
{
(se3b = 1.45000005);
}
(se39 = se3b);
}
float sd75 = ((sd64 * scc1[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))]) * se39);
[branch] if (sd5e)
{
(sd4a += (1.10000002 * (sd4b.w - 0.5)));
}
(sd2c._ulab = f_tone(sd41, sd75, sd4a));
(sd2c._ulab2 = f_tone(sd41, (sd75 + ((sd2f.y - 0.449999988) * 0.129999995)), (sd4a * 0.5)));
}
}
}
}
}
}
}
bool se3d = (sd30 == 5);
[branch] if ((!se3d))
{
(se3d = (sd30 == 6));
}
bool se3c = se3d;
[branch] if (se3c)
{
(se3c = (frac((sd2f.x * 17.0)) < (0.0299999993 - (0.0199999996 * _uuNight))));
}
[branch] if (se3c)
{
(sd2c._ulab = lerp(sd41, f_opposite(sd41), 0.600000024));
bool se3e = sd5a;
[branch] if (se3e)
{
(se3e = (sd51.z > 0.400000006));
}
[branch] if (se3e)
{
float3 se3f = {0, 0, 0};
[branch] if (sd53)
{
(se3f = float3(0.899999976, -0.0219999999, 0.0320000015));
}
else
{
(se3f = float3(0.930000007, -0.0120000001, 0.0850000009));
}
(sd2c._ulab = se3f);
}
(sd2c._ulab2 = f_tone(sd2c._ulab, 0.0599999987, 0.0));
}
bool se40 = (sd30 == 7);
[branch] if (se40)
{
(se40 = (sd2d._ubulge > 0.100000001));
}
[branch] if (se40)
{
float sd76 = f_ramp_(0.379999995, 0.779999971, length(sd2d._un.xy));
[branch] if ((sd76 > sd2f.z))
{
float2 sd77 = f_unit_((sd2d._un.xy + 9.99999975e-05));
float sd78 = atan_emu(((sd2d._udir.x * sd77.y) - (sd2d._udir.y * sd77.x)), dot(sd2d._udir, sd77));
[branch] if (sd3a)
{
(sd2c._up += ((sd77 * (1.0 + (6.0 * sd2e.w))) * _uuZoom));
}
else
{
float se41 = {0};
[branch] if ((abs(sd78) > 1.57079995))
{
(se41 = (sd78 - (sign(sd78) * 3.14159274)));
}
else
{
(se41 = sd78);
}
(sd2c._uturn += (clamp(se41, -1.20000005, 1.20000005) * 0.850000024));
(sd2c._up += ((sd77 * (3.0 + (7.0 * sd2e.w))) * _uuZoom));
(sd2c._ulen *= (0.75 + (0.5 * sd2f.y)));
(sd2c._ufollow = 0.300000012);
}
}
}
[branch] if (sd3b)
{
(sd2c._ulen = (lerp(7.0, 14.0, sd2e.z) * _uuZoom));
(sd2c._uwid = (lerp(2.5999999, 4.19999981, sd2e.w) * _uuZoom));
(sd2c._ulab = (sd2d._ulab + vec3_ctor(((sd2f.x - 0.5) * 0.0599999987), ((sd2f.yz - 0.5) * 0.0199999996))));
(sd2c._ulab2 = (sd2c._ulab + vec3_ctor((0.0500000007 * (sd2f.y - 0.400000006)), 0.0, 0.0)));
(sd2c._ufoot = f_pick_int2(int2(0, 6), sd2f.y));
(sd2c._ubend = 0.0);
(sd2c._uheight = 0.699999988);
(sd2c._udry = lerp(0.550000012, 0.100000001, sd3d));
(sd2c._usoft = 0.25);
(sd2c._uwet = 0.0);
(sd2c._uclip = true);
return;
}
(sd2c._udry = (0.0799999982 + ((0.340000004 * sd2f.x) * sd2f.x)));
(sd2c._usoft = lerp(0.140000001, 0.5, sd2f.y));
float se42 = {0};
bool se43 = (sd30 == 5);
[branch] if ((!se43))
{
(se43 = (sd30 == 6));
}
[branch] if (se43)
{
(se42 = 1.25);
}
else
{
(se42 = 0.800000012);
}
float se44 = {0};
[branch] if (sd65)
{
(se44 = 0.600000024);
}
else
{
(se44 = 1.0);
}
(sd2c._uwet = min(0.949999988, ((se42 * f_ramp_(0.25, 1.0, ((sd2e.x * 0.5) + (sd2f.z * 0.5)))) * se44)));
float se45 = {0};
[branch] if (sd65)
{
(se45 = 1.20000005);
}
else
{
(se45 = 1.0);
}
float se46 = {0};
[branch] if (sd59)
{
(se46 = 0.540000021);
}
else
{
(se46 = 1.0);
}
(sd2c._uheight = (((scc4[int_ctor(clamp(float_ctor_int(sd30), 0.0, 15.0))] * (0.649999976 + (0.649999976 * sd2e.w))) * se45) * se46));
[branch] if (sd59)
{
(sd2c._udry *= 0.5);
(sd2c._uwet = (0.25 + (0.400000006 * sd2e.x)));
}
bool se47 = (sd30 == 1);
[branch] if (se47)
{
(se47 = (sd58 > 0.0));
}
[branch] if (se47)
{
(sd2c._uheight *= (1.0 - (0.74000001 * sd58)));
(sd2c._udry *= (1.0 - (0.5 * sd58)));
(sd2c._uwid *= (1.0 + (0.349999994 * sd58)));
}
[branch] if (sd3a)
{
(sd2c._udry = (0.0299999993 + ((0.180000007 * sd2f.x) * sd2f.x)));
(sd2c._usoft = 0.140000001);
(sd2c._uwet = 0.119999997);
(sd2c._uheight = (0.850000024 + (0.600000024 * sd2e.y)));
}
[branch] if (sd34)
{
(sd2c._udry = 0.100000001);
(sd2c._usoft = 0.159999996);
(sd2c._uwet = 0.0);
(sd2c._uheight = (0.400000006 + (0.300000012 * sd2e.y)));
}
[branch] if ((sd30 == 11))
{
(sd2c._udry *= 0.5);
(sd2c._usoft = (0.449999988 + (0.300000012 * sd2f.y)));
(sd2c._uwet = (0.349999994 + (0.5 * sd2e.x)));
}
float se48 = {0};
bool se49 = (sd30 == 1);
[branch] if ((!se49))
{
(se49 = (sd30 == 3));
}
[branch] if (se49)
{
(se48 = 7.0);
}
else
{
float se4a = {0};
bool se4b = (sd30 == 0);
[branch] if ((!se4b))
{
(se4b = (sd30 == 2));
}
[branch] if (se4b)
{
(se4a = 3.5);
}
else
{
float se4c = {0};
[branch] if ((sd30 == 4))
{
(se4c = 4.0);
}
else
{
(se4c = 0.0);
}
(se4a = se4c);
}
(se48 = se4a);
}
float sd79 = se48;
[branch] if ((sd79 > 0.0))
{
float sd7a = (5.0 + (3.0 * sd2e.z));
float sd7b = frac(((_uuTime / sd7a) + sd2f.w));
float sd7c = (f_ramp_(0.0, 0.239999995, sd7b) * f_ramp_(1.0, 0.75999999, sd7b));
float2 se4d = {0, 0};
[branch] if ((sd30 == 4))
{
(se4d = vec2_ctor(1.0, (1.79999995 * f_ramp_(0.600000024, 0.899999976, abs(sd2d._udir.y)))));
}
else
{
(se4d = f_wind(sd2d._up));
}
float sd7d = (((dot(se4d, sd2d._udir) * sd79) * sd7a) * (sd7b - 0.5));
bool se4e = (sd7b > 0.5);
[branch] if (se4e)
{
(se4e = (sd30 != 4));
}
[branch] if (se4e)
{
float2 sd7e = ((-sd2d._udir) * sign(sd7d));
float sd7f = f_part(sd2d._up);
{ [loop] for(int sd80 = {1}; (sd80 <= 4); (sd80++))
{
[branch] if ((abs((f_part((sd2d._up + ((((sd7e * 0.125) * sd79) * sd7a) * float_ctor_int(sd80)))) - sd7f)) > 0.00200000009))
{
(sd7d = 0.0);
break;
}
}
}
}
float2 sd81 = (sd2d._udir * sign(sd7d));
float sd82 = (abs(sd7d) / 3.0);
float sd83 = f_part(sd2c._up);
{ [loop] for(int sd84 = {0}; (sd84 < 3); (sd84++))
{
[branch] if ((abs((f_part((sd2c._up + (sd81 * sd82))) - sd83)) > 0.00200000009))
{
{ for(float sd85 = (sd82 * 0.5); (sd85 > 0.400000006); (sd85 *= (0.5 + 0.0)))
{
[branch] if ((abs((f_part((sd2c._up + (sd81 * sd85))) - sd83)) < 0.00200000009))
{
(sd2c._up += ((sd81 * sd85) + float2(0.0, 0.0)));
}
}
}
break;
}
(sd2c._up += (sd81 * sd82));
float2 sd86 = f_flowAt(sd2c._up);
float2 se4f = {0, 0};
[branch] if ((dot(sd86, sd81) < 0.0))
{
(se4f = (-sd86));
}
else
{
(se4f = sd86);
}
(sd81 = se4f);
}
}
(sd2c._udry = lerp(1.0, sd2c._udry, sd7c));
(sd2c._ulen *= (0.449999988 + (0.550000012 * sd7c)));
}
else
{
bool se50 = (sd30 == 6);
[branch] if ((!se50))
{
(se50 = (sd30 == 7));
}
[branch] if (se50)
{
float se51 = {0};
[branch] if ((sd30 == 6))
{
(se51 = 0.100000001);
}
else
{
(se51 = 0.0700000003);
}
(sd2c._uturn += (se51 * sin(((((_uuTime * 0.899999976) - (sd2d._up.x * 0.0109999999)) + (sd2d._up.y * 0.00600000005)) + (sd2f.w * 0.800000012)))));
}
}
}
void f_plan_()
{
int2 sd88 = ivec2_ctor(gl_FragCoord.xy);
int sd89 = (((sd88.y - _uuRow) * 256) + sd88.x);
(sc3f = (sc40 = (sc41 = (sc42 = float4(0.0, 0.0, 0.0, 0.0)))));
int se52 = {0};
[branch] if ((_uuPicked < 0))
{
(se52 = (_uuGrid.x * _uuGrid.y));
}
else
{
(se52 = _uuPicked);
}
[branch] if ((sd89 >= se52))
{
return;
}
uint sd8a = f_cellOf_int(sd89);
uint sd8b = ((sd8a * 3) + (_uuSalt * 7919));
float4 sd8c = f_rnd4_uint(sd8b);
float4 sd8d = f_rnd4_uint((sd8b ^ 1540483477));
float2 sd8e = (((vec2_ctor(float_ctor_uint((sd8a % uint_ctor_int(_uuGrid.x))), float_ctor_uint((sd8a / uint_ctor_int(_uuGrid.x)))) + 0.5) / vec2_ctor_int2(_uuGrid)) * float2(1000.0, 800.0));
_sField_0 sd8f = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
(sd8f._ucell = sd8e);
(sd8f._up = (sd8e + ((((sd8c.xy - 0.5) * _uuJitter) / vec2_ctor_int2(_uuGrid)) * float2(1000.0, 800.0))));
float2 sd90 = (clamp(sd8f._up, float2(0.0, 0.0), float2(1000.0, 800.0)) / float2(1000.0, 800.0));
float4 sd91 = f_idAt(sd8f._up);
float4 sd92 = gl_texture2DLod(_uuFlow, sd90, 0.0);
float4 sd93 = gl_texture2DLod(_uuForm, sd90, 0.0);
(sd8f._umat = int_ctor(((sd91.x * 255.0) + 0.5)));
(sd8f._uglow = sd91.w);
(sd8f._ulab = f_toLab(gl_texture2DLod(_uuAlbedo, (clamp(f_inward(sd8f._up, 5.0), float2(0.0, 0.0), float2(1000.0, 800.0)) / float2(1000.0, 800.0)), _uuLod).xyz));
(sd8f._udir = f_half_(sd92.xy));
(sd8f._uconf = sd92.z);
(sd8f._uair = max((sd92.w - 1.0), 0.0));
(sd8f._un = vec3_ctor(sd93.xy, sqrt(max((1.0 - dot(sd93.xy, sd93.xy)), 0.0199999996))));
(sd8f._uh = sd93.z);
(sd8f._ubulge = sd93.w);
(sd8f._udetail = gl_texture2DLod(_uuGuide, sd90, 0.0).w);
_sStroke_0 sd94 = {0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0};
(sd94._up = sd8f._up);
(sd94._ulen = _uuSize.x);
(sd94._uwid = _uuSize.y);
(sd94._uturn = 0.0);
(sd94._ubend = 0.0);
(sd94._ufollow = 1.0);
(sd94._ulab = (sd94._ulab2 = sd8f._ulab));
(sd94._udry = 0.119999997);
(sd94._usoft = 0.25);
(sd94._uheight = 1.0);
(sd94._ufoot = 0.0);
(sd94._uwet = 0.0);
(sd94._uclip = false);
f_hand__sStroke_0__sField_0_float4_float4(sd94, sd8f, sd8c, sd8d);
bool se54 = (sd94._udry > 0.970000029);
[branch] if ((!se54))
{
(se54 = (sd94._ulen < 0.400000006));
}
bool se53 = se54;
[branch] if ((!se53))
{
(se53 = (sd94._uwid < 0.200000003));
}
[branch] if (se53)
{
return;
}
float se55 = {0};
[branch] if ((!sd94._uclip))
{
(se55 = -1.0);
}
else
{
float se56 = {0};
bool se57 = (sd8f._umat == 5);
[branch] if ((!se57))
{
(se57 = (sd8f._umat == 6));
}
[branch] if (se57)
{
(se56 = 5.0);
}
else
{
float se58 = {0};
bool se59 = (sd8f._umat <= 3);
[branch] if (se59)
{
(se59 = (sd8f._umat > 0));
}
[branch] if (se59)
{
(se58 = (0.800000012 + (0.25 * sd94._uwid)));
}
else
{
(se58 = 0.800000012);
}
(se56 = se58);
}
(se55 = se56);
}
float sd95 = se55;
float2 sd96 = f_rot(f_flowAt(sd94._up), sd94._uturn);
float2 sd97[2] = {0, 0, 0, 0};
float se5a = {0};
bool se5c = sd94._uclip;
[branch] if (se5c)
{
(se5c = (sd8f._umat <= 3));
}
bool se5b = se5c;
[branch] if (se5b)
{
(se5b = (sd8f._umat > 0));
}
[branch] if (se5b)
{
(se5a = 21.0);
}
else
{
(se5a = 0.0);
}
float sd98 = f_trace__sStroke_0_float2(sd94, sd96, sd95, se5a, sd97);
[branch] if ((sd98 < 2.0))
{
return;
}
(sd94._uwid = min(sd94._uwid, max(1.79999995, (0.449999988 * sd98))));
[branch] if ((sd8d.w < 0.349999994))
{
(sd96 = (-sd96));
float2 sd99 = sd97[0];
(sd97[0] = sd97[1]);
(sd97[1] = sd99);
}
(sc3f = vec4_ctor((sd94._up - sd8e), sd97[0]));
float se5d = {0};
[branch] if ((sd8c.w < 0.5))
{
(se5d = (-sd94._uwid));
}
else
{
(se5d = sd94._uwid);
}
(sc40 = vec4_ctor(sd97[1], atan_emu(sd96.y, sd96.x), se5d));
(sc41 = vec4_ctor(f_fromLab(sd94._ulab), sd94._udry));
float3 sd9a = f_fromLab(sd94._ulab2);
(sc42 = vec4_ctor((sd94._ufoot + min(sd94._uwet, 0.959999979)), (floor(((min(sd94._uheight, 3.0) * 20.0) + 0.5)) + min(sd94._usoft, 0.899999976)), ((floor(((sd9a.x * 31.0) + (sd8c.x * 0.999000013))) * 64.0) + floor(((sd9a.y * 63.0) + 0.5))), sd9a.z));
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
float4 se5e = {0, 0, 0, 0};
[branch] if ((_uuQuarter == 0))
{
(se5e = sc3f);
}
else
{
float4 se5f = {0, 0, 0, 0};
[branch] if ((_uuQuarter == 1))
{
(se5f = sc40);
}
else
{
float4 se60 = {0, 0, 0, 0};
[branch] if ((_uuQuarter == 2))
{
(se60 = sc41);
}
else
{
(se60 = sc42);
}
(se5f = se60);
}
(se5e = se5f);
}
(out_oAll = se5e);
return generateOutput();
}

