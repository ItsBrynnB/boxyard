/* Boxyard light and lens. Loaded before anything is drawn.
   - Every standard material is taught four extra things: which container a point is inside, daylight through that container's openings,
     what the inside of the room reflects (a "probe": the room photographed from its middle), and contact shading.
   - GFX.render() draws a frame: contact shading and light shafts at half size, the scene in HDR, then bloom, eye adaptation and tone.
   - GFX.still() averages many slightly different frames into one photo, with real lens blur and soft sun.
   Layers: 0 solid things, 1 glass, leaves, water and sky (no contact shading), 2 tools and markers (never in reflections), 3 grass. */
const GN = 3, GO = 20, GL_ = 18, GR_ = 18;
const vecs = (n, k = 4) => Array.from({ length: n }, () => k === 4 ? new THREE.Vector4() : new THREE.Vector3());
const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
const GU = { gN: { value: 0 }, gBc: { value: vecs(GN) }, gBh: { value: vecs(GN) }, gPp: { value: vecs(GN) }, gON: { value: 0 }, gOc: { value: vecs(GO) }, gOh: { value: vecs(GO) }, gOa: { value: vecs(GO) }, gLp: { value: vecs(GL_) }, gLc: { value: vecs(GL_) }, gLN: { value: 0 }, gLV: { value: 0 }, gVol: { value: blank }, gVc: { value: v3(0, 0, 0) }, gVh: { value: v3(1, 1, 1) }, gVon: { value: 0 }, gRN: { value: 0 }, gR: { value: vecs(GR_) },
  gP0: { value: blank }, gP1: { value: blank }, gP2: { value: blank }, gAO: { value: blank }, gAOon: { value: 0 }, gNoise: { value: noiseTex }, gSky: { value: v3(0, 0, 0) }, gGnd: { value: v3(0, 0, 0) }, gEnvK: { value: 1.3 }, gOpen: { value: 0 }, gRes: { value: new THREE.Vector2(1, 1) }, gFr: { value: 0 }, gT: { value: 0 }, gSoft: { value: .001 }, gG1: { value: new THREE.Color() }, gG2: { value: new THREE.Color() }, gG3: { value: v3(1, 1, 1) } };
const IGN = 'float gIGN(vec2 p){return fract(52.9829189*fract(dot(p+gFr*5.588238,vec2(.06711056,.00583715))));}';
const G_VERT = `uniform float gT;uniform sampler2D gNoise;uniform int gN,gRN;uniform vec4 gBc[${GN}],gBh[${GN}],gR[${GR_}];varying vec3 vGW;
#ifdef GRASS
varying vec3 vGC;uniform vec3 gG1,gG2,gG3;
#endif
`;
const G_GROUND = 'vec3 gGround(vec2 w){float a=texture2D(gNoise,w*.0093).r,b=texture2D(gNoise,w*.047+.31).g,c=texture2D(gNoise,w*.31+.7).g;float k=smoothstep(.42,.6,a*.55+b*.45);return mix(gG1,gG2,k)*(.72+.56*c);}';
const G_FRAG = `varying vec3 vGW;int gIdx=-1;float gA=1.;vec3 gNw=vec3(0.,1.,0.);
uniform int gN,gON,gLN,gLV,gVon;uniform sampler2D gVol;uniform vec3 gVc,gVh;uniform vec4 gLc[${GL_}],gBc[${GN}],gBh[${GN}],gPp[${GN}],gOc[${GO}],gOh[${GO}],gOa[${GO}],gLp[${GL_}];uniform sampler2D gP0,gP1,gP2,gAO,gNoise;uniform vec3 gSky,gGnd;uniform float gAOon,gEnvK,gOpen,gFr,gSoft,gT;uniform vec2 gRes;uniform vec3 gG1,gG2,gG3;
#ifdef GRASS
varying vec3 vGC;
#endif
${IGN}${G_GROUND}
int gIn(vec3 p){for(int i=0;i<${GN};i++){if(i>=gN)break;if(all(lessThan(abs(p-gBc[i].xyz),gBh[i].xyz)))return i;}return -1;}
/* can light get from a to b through an opening? */
float gPass(vec3 a,vec3 b,bool joints){float v=0.;vec3 d=b-a;for(int i=0;i<${GO};i++){if(i>=gON)break;if(gOa[i].w==0.||(joints&&gOa[i].w>0.))continue;vec3 ax=gOa[i].xyz;float q=dot(d,ax);if(abs(q)<1e-4)continue;float t=dot(gOc[i].xyz-a,ax)/q;if(t<0.||t>1.)continue;vec3 e=abs(a+d*t-gOc[i].xyz)-gOh[i].xyz-ax*9.;float m=max(e.x,max(e.y,e.z));v=max(v,smoothstep(.07,-.07,m)*abs(gOa[i].w));}return v;}
/* the light grid: for each container (and the yard, k=3) what falls on a surface facing each of six ways, 40 x 10 x 10 points, all in one picture */
vec4 gCell(int k,int f,vec2 xz,float y0,float fy){float v=(float((k*6+f)*10)+xz.y)/240.;return mix(texture2D(gVol,vec2((y0*40.+xz.x)/400.,v)),texture2D(gVol,vec2((min(y0+1.,9.)*40.+xz.x)/400.,v)),fy);}
vec3 gGrid(int k,vec3 p,vec3 n){vec3 c=gVc,h=gVh;if(k<3){c=gBc[k].xyz;h=gBh[k].xyz-.09;}vec3 q=(p-c)/h*.5+.5;if(h.z>h.x)q.xz=q.zx;vec2 xz=clamp(q.xz*vec2(40.,10.),vec2(.5),vec2(39.5,9.5));float y=clamp(q.y*10.-.5,0.,9.),y0=floor(y);vec3 w=n*n;vec4 s=gCell(k,n.x<0.?1:0,xz,y0,y-y0)*w.x+gCell(k,n.y<0.?3:2,xz,y0,y-y0)*w.y+gCell(k,n.z<0.?5:4,xz,y0,y-y0)*w.z;return s.rgb/max(s.a,.02);}
/* daylight arriving through the openings of the room this point is in */
vec3 gDay(vec3 n){vec3 s=vec3(0.);for(int i=0;i<${GO};i++){if(i>=gON)break;if(gOa[i].w<=0.)continue;vec3 c=gOc[i].xyz,h=gOh[i].xyz,q=mix(c,clamp(vGW,c-h,c+h),.55),d=q-vGW;float r2=dot(d,d);vec3 l=d/sqrt(r2+1e-5);float cs=max(0.,dot(n,l)*.92+.08);if(cs<=0.)continue;float cp=abs(dot(l,gOa[i].xyz)),E=gOh[i].w*cs*cp/(r2+gOh[i].w*.4);if(int(gOc[i].w)!=gIdx)E*=gPass(vGW,c,true);s+=E*2.1*gOa[i].w*mix(gGnd,gSky,smoothstep(-.3,.3,l.y));}return s;}
`;
const G_ENV = `#if defined( USE_ENVMAP )
vec4 gCube(int k,vec3 d,float r){if(k==0)return textureCubeUV(gP0,d,r);if(k==1)return textureCubeUV(gP1,d,r);return textureCubeUV(gP2,d,r);}
vec3 getIBLIrradiance(const in vec3 normal){vec3 n=inverseTransformDirection(normal,viewMatrix),s=vec3(0.);if(gIdx>=0)s=gGrid(gIdx,vGW,n);if(gIdx<0||gOpen>.004){vec3 o=textureCubeUV(envMap,n,1.).rgb*PI*envMapIntensity*gEnvK;if(gIdx<0){s=o;if(gVon>0&&all(lessThan(abs(vGW-gVc),gVh)))s+=gGrid(3,vGW+n*.2,n);}else s=mix(s,o,gOpen);}return s;}
vec3 getIBLRadiance(const in vec3 viewDir,const in vec3 normal,const in float roughness){vec3 r=reflect(-viewDir,normal);r=normalize(mix(r,normal,roughness*roughness));r=inverseTransformDirection(r,viewMatrix);
if(gIdx<0||gOpen>.3)return textureCubeUV(envMap,r,roughness).rgb*envMapIntensity*gEnvK;
vec3 c=gBc[gIdx].xyz,h=gBh[gIdx].xyz,a=(c+h-vGW)/r,b=(c-h-vGW)/r,f=max(a,b);float t=min(f.x,min(f.y,f.z));vec3 d=normalize(vGW+r*max(t,0.)-gPp[gIdx].xyz);return gCube(gIdx,normalize(mix(d,r,roughness*roughness)),roughness).rgb;}
#endif`;
const G_SHADOW = `vec2 cubeToUV(vec3 v,float t);
float gBlur2(sampler2D m,vec3 c);
float gBlur(sampler2D m,vec3 c){vec2 e=abs(c.xy-.5);float k=smoothstep(.5,.4,max(e.x,e.y));return k<=0.?1.:mix(1.,gBlur2(m,c),k);}
float gBlur2(sampler2D m,vec3 c){float a=gIGN(gl_FragCoord.xy)*6.2832,b=0.,n=0.,S=gSoft*.16;for(int i=0;i<8;i++){float r=sqrt(float(i)/7.),t=float(i)*2.39996+a;float d=unpackRGBAToDepth(texture2D(m,c.xy+vec2(cos(t),sin(t))*r*S));if(d<c.z-.0004){b+=d;n+=1.;}}
if(n<.5){for(int i=0;i<4;i++){float t=float(i)*1.5708+a;b+=texture2DCompare(m,c.xy+vec2(cos(t),sin(t))*.0002,c.z);}return b*.25;}float w=clamp((c.z-b/n)*gSoft,.00034,S),s=0.;for(int i=0;i<14;i++){float r=sqrt((float(i)+.5)/14.),t=float(i)*2.39996+a;s+=texture2DCompare(m,c.xy+vec2(cos(t),sin(t))*r*w,c.z-w*.09);}return s/14.;}
`;
const G_AO = `float gShade(){if(gAOon<.5)return 1.;vec2 s=gRes*.5,q=gl_FragCoord.xy*.5-.5,b=floor(q),f=q-b;float z=vViewPosition.z,w=0.,v=0.;for(int i=0;i<4;i++){vec2 o=vec2(float(i&1),float(i>>1));vec4 t=texture2D(gAO,(b+o+.5)/s);vec2 m=mix(1.-f,f,o);float k=(m.x*m.y+.02)*(max(0.,1.-abs(t.g-z)/(.1+z*.06))+.0004*step(abs(t.g-z),.6));w+=k;v+=k*t.r;}return w>1e-7?v/w:1.;}`;
function teach(sh) {
  Object.assign(sh.uniforms, GU); const C = THREE.ShaderChunk;
  sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\n' + G_VERT + `
#ifdef GRASS
${G_GROUND}
#endif
#if defined(GRASS)||defined(SWAY)
vec2 gWind(vec2 p,float h){vec4 n=texture2D(gNoise,p*.013+vec2(gT*.021,gT*.013)),m=texture2D(gNoise,p*.09+vec2(-gT*.07,gT*.05));return ((n.rg-.5)*1.5+(m.rg-.5)*.5)*h;}
#endif`).replace('#include <begin_vertex>', `#include <begin_vertex>
#ifdef GRASS
vec3 gI=(modelMatrix*instanceMatrix[3]).xyz;float gK=1.;for(int i=0;i<${GN};i++){if(i>=gN)break;vec3 q=abs(gI-gBc[i].xyz)-gBh[i].xyz-vec3(.16,.4,.16);if(max(q.x,max(q.y,q.z))<0.)gK=0.;}for(int i=0;i<${GR_};i++){if(i>=gRN)break;vec2 q=abs(gI.xz-gR[i].xy)-gR[i].zw;if(max(q.x,q.y)<0.)gK=0.;}
gK*=smoothstep(34.,24.,length(gI.xz-cameraPosition.xz));transformed*=gK;vGC=gGround(gI.xz);
#endif`).replace('#include <project_vertex>', `#ifdef GRASS
{vec3 s=vec3(length(instanceMatrix[0].xyz),1.,1.);vec2 w=gWind(gI.xz,transformed.y*2.2);transformed+=(transpose(mat3(instanceMatrix))*vec3(w.x,0.,w.y))/(s.x*s.x);}
#endif
#ifdef SWAY
{float h=max(0.,transformed.y-1.2);vec2 w=gWind((modelMatrix*instanceMatrix[3]).xz+transformed.xz*.6,h*.05+length(transformed.xz)*.09);transformed.xz+=w;transformed.y-=length(w)*.25;}
#endif
#include <project_vertex>`).replace('#include <worldpos_vertex>', `#include <worldpos_vertex>
{vec4 gW=vec4(transformed,1.);
#ifdef USE_INSTANCING
gW=instanceMatrix*gW;
#endif
vGW=(modelMatrix*gW).xyz;}`);
  let F = sh.fragmentShader;
  F = F.replace('#include <common>', '#include <common>\n' + G_FRAG).replace('#include <envmap_physical_pars_fragment>', G_ENV)
    .replace('#include <shadowmap_pars_fragment>', C.shadowmap_pars_fragment.replace('float getShadow(', G_SHADOW + `float gLampShadow(sampler2D m,vec3 c,float n,float f){float d=(length(c)-n)/(f-n)-.007;vec3 q=normalize(c),t=normalize(cross(q,abs(q.y)<.9?vec3(0.,1.,0.):vec3(1.,0.,0.))),b=cross(q,t);float a=gIGN(gl_FragCoord.xy)*6.2832,s=0.;for(int i=0;i<4;i++){float r=sqrt((float(i)+.5)/4.)*.02,h=float(i)*2.39996+a;s+=texture2DCompare(m,cubeToUV(q+(t*cos(h)+b*sin(h))*r,1./1024.),d);}return s*.25;}
` + 'float getShadow(').replace('#if defined( SHADOWMAP_TYPE_PCF )', '#if 1\nshadow=gBlur(shadowMap,shadowCoord.xyz);\n#elif defined( SHADOWMAP_TYPE_PCF )') + '\n' + G_AO)
    .replace('#include <normal_fragment_begin>', '#if defined(GRASS)||defined(LEAFY)\n' + C.normal_fragment_begin.replace('gl_FrontFacing ? 1.0 : - 1.0', '1.0') + '\n#else\n' + C.normal_fragment_begin + '\n#endif')
    .replace('#include <map_fragment>', `#include <map_fragment>
#ifdef GROUND
{vec2 w=vGW.xz;vec3 g=gGround(w)*mix(1.,diffuseColor.r,.75);float d=0.;for(int i=0;i<${GN};i++){if(i>=gN)break;vec3 q=abs(vGW-gBc[i].xyz)-gBh[i].xyz;if(q.y<.3)d=max(d,smoothstep(1.1,0.,length(max(q.xz,0.))+(texture2D(gNoise,w*.21).g-.5)*1.4));}diffuseColor.rgb=mix(g,g*gG3,d);}
#endif
#if defined(LEAFY)&&defined(USE_MAP)
diffuseColor.rgb/=max(diffuseColor.a,.15);{vec2 q=fwidth(vUv)*vec2(512.,256.);diffuseColor.a=min(1.,diffuseColor.a*(1.+max(0.,log2(max(q.x,q.y)))*.32));}gA=diffuseColor.a;
#endif
#ifdef GRASS
diffuseColor.rgb*=vGC;
#endif
#ifdef SKINNY
{vec2 w=vec2(vGW.x+vGW.z,vGW.y);float n=texture2D(gNoise,w*.23).g,m=texture2D(gNoise,vec2(w.x*2.1,w.y*.09)).g,lo=vGW.y;float gr=smoothstep(.62,.0,lo+(n-.5)*.7)*.34+smoothstep(.55,.8,m)*.1;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.21,.17,.13)*(.6+.8*n),gr);}
#endif`)
    .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
#ifdef SKINNY
{float n=texture2D(gNoise,vec2(vGW.x+vGW.z,vGW.y)*.31).r;roughnessFactor=clamp(roughnessFactor*(.62+.85*n),.05,1.);}
#endif`)
    .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
#ifdef SKINNY
{vec2 w=vec2(vGW.x+vGW.z,vGW.y+vGW.x*.5*step(.7,abs(inverseTransformDirection(geometryNormal,viewMatrix).y)));float e=.02;vec4 a=texture2D(gNoise,w*.11),b=texture2D(gNoise,w*.11+vec2(e,0.)),c=texture2D(gNoise,w*.11+vec2(0.,e)),f=texture2D(gNoise,w*1.7);vec3 T=normalize(cross(vec3(0.,1.,.01),inverseTransformDirection(geometryNormal,viewMatrix)));vec3 g=T*(a.a-b.a)+vec3(0.,1.,0.)*(a.a-c.a);normal=normalize(normal+(viewMatrix*vec4(g*.42+T*(f.b-.5)*.035,0.)).xyz);}
#endif
#ifdef POOL
{vec2 w=vGW.xz;vec4 b=texture2D(gNoise,w*.21+vec2(-gT*.02,gT*.016)),c=texture2D(gNoise,w*.5+vec2(gT*.03,-gT*.025));vec2 g=((b.rg-.5)*.5+(c.rg-.5)*.3)*.34;normal=normalize((viewMatrix*vec4(g.x,1.,g.y,0.)).xyz);}
#endif
#ifdef WATER
{vec2 w=vGW.xz;vec4 a=texture2D(gNoise,w*.045+vec2(gT*.012,gT*.02)),b=texture2D(gNoise,w*.17+vec2(-gT*.03,gT*.024)),c=texture2D(gNoise,w*.6+vec2(gT*.06,-gT*.05));float k=1./(1.+vViewPosition.z*.02);vec2 g=((a.rg-.5)*.5+(b.rg-.5)*.45+(c.rg-.5)*.3*k)*.42;normal=normalize((viewMatrix*vec4(g.x,1.,g.y,0.)).xyz);float s=smoothstep(-23.,-60.,w.y);diffuseColor.rgb=mix(vec3(.16,.5,.5),vec3(.008,.08,.14),s);float fo=smoothstep(.0,1.,1.-abs(w.y+23.4+sin(gT*.5+w.x*.06)*1.1+(b.r-.5)*4.)*.55)*smoothstep(.35,.6,c.g+b.g*.4);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.9),fo);diffuseColor.a=max(fo,smoothstep(-21.4,-27.,w.y+(b.r-.5)*2.)*.96);roughnessFactor=mix(.09,.8,fo);}
#endif`)
    .replace('#include <lights_physical_fragment>', 'gNw=inverseTransformDirection(geometryNormal,viewMatrix);gIdx=gIn(vGW+gNw*.05);\n#include <lights_physical_fragment>')
    .replace('#include <lights_fragment_begin>', C.lights_fragment_begin.replace(/#pragma unroll_loop_start\s+for \( int i = 0; i < NUM_POINT_LIGHTS[\s\S]*?#pragma unroll_loop_end/, `#pragma unroll_loop_start
for ( int i = 0; i < NUM_POINT_LIGHTS; i ++ ) {
pointLight=pointLights[ i ];getPointLightInfo(pointLight,geometry,directLight);if(directLight.visible&&dot(geometry.normal,directLight.direction)>0.){
#if defined( USE_SHADOWMAP ) && ( UNROLLED_LOOP_INDEX < NUM_POINT_LIGHT_SHADOWS )
directLight.color*=gLampShadow(pointShadowMap[ i ],vPointShadowCoord[ i ].xyz,pointLightShadows[ i ].shadowCameraNear,pointLightShadows[ i ].shadowCameraFar);
#endif
RE_Direct( directLight, geometry, material, reflectedLight );}
}
#pragma unroll_loop_end`).replace('#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )', `/* lamps out in the open; the ones indoors are in the light grid */
if(gIdx<0)for(int i=0;i<4;i++){if(i>=gLN)break;vec3 d=(viewMatrix*vec4(gLp[i].xyz,1.)).xyz-geometry.position;float r=length(d);if(r>gLc[i].w)continue;d/=r;if(dot(geometry.normal,d)<=0.)continue;float k=pow(1.-r/gLc[i].w,1.6);directLight.direction=d;directLight.color=gLc[i].rgb*k;RE_Direct(directLight,geometry,material,reflectedLight);}
#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )`)
      .replace('directLight.color *= all( bvec2( directLight.visible, receiveShadow ) ) ? getShadow( directionalShadowMap', '\n#if !defined(LEAFY)&&!defined(GRASS)\nif(dot(geometry.normal,directLight.direction)<=0.)directLight.color=vec3(0.);else\n#endif\ndirectLight.color *= receiveShadow ? getShadow( directionalShadowMap')
      .replace('shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;\n\t\t#endif', `shadowRadius, vDirectionalShadowCoord[ i ] ) : 1.0;
#if defined(LEAFY)||defined(GRASS)
reflectedLight.directDiffuse+=directLight.color*diffuseColor.rgb*vec3(1.,1.05,.5)*(.32*max(0.,dot(-geometry.normal,directLight.direction))+.5*pow(max(0.,dot(-geometry.viewDir,directLight.direction)),4.));
#endif
#endif`))
    .replace('#include <aomap_fragment>', `{float o=gShade();vec3 al=material.diffuseColor;vec3 mb=max(vec3(o),((o*(2.0404*al-.3324)+(-4.7951*al+.6417))*o+(2.7552*al+.6903))*o);reflectedLight.indirectDiffuse*=mb;reflectedLight.indirectSpecular*=computeSpecularOcclusion(saturate(dot(geometry.normal,geometry.viewDir)),o,material.roughness);reflectedLight.directDiffuse*=mix(1.,o,.3);}`)
    .replace('#include <output_fragment>', `#ifdef GLASSY
{float fr=.04+.96*pow(1.-abs(dot(geometry.normal,geometry.viewDir)),5.),a=clamp(diffuseColor.a+fr,0.,1.);vec3 sp=reflectedLight.indirectSpecular/max(.04,fr)*fr+reflectedLight.directSpecular;outgoingLight=(reflectedLight.indirectSpecular+reflectedLight.directSpecular*.6+(reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*diffuseColor.a*.25)/a;diffuseColor.a=a;}
#endif
#include <output_fragment>
{vec3 o=gl_FragColor.rgb;gl_FragColor.rgb=(o.r>=0.&&o.g>=0.&&o.b>=0.)?min(o,vec3(14.)):vec3(0.);}   // a glint too bright for the format would turn into a black hole in the reflections
#if defined(LEAFY)&&defined(USE_MAP)
gl_FragColor.a=clamp((gA-.45)/max(fwidth(gA),.05)+.5,0.,1.);
#endif`);
  sh.fragmentShader = F;
}
THREE.MeshStandardMaterial.prototype.onBeforeCompile = teach;

/* ---------- full-screen passes ---------- */
const GFX = (() => {
  const G = { on: true, quality: 1, stats: '' }, quad = new THREE.Mesh(new THREE.BufferGeometry()), qs = new THREE.Scene(), qc = new THREE.Camera(); quad.geometry.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); quad.frustumCulled = false; qs.add(quad);
  const VS = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', pass = (u, fs, x = {}) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: 'varying vec2 v;\n' + fs, depthTest: false, depthWrite: false, toneMapped: false, ...x });
  let R; const blit = (m, t) => { quad.material = m; R.setRenderTarget(t); R.render(qs, qc); };
  const HF = { type: THREE.HalfFloatType, format: THREE.RGBAFormat, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, generateMipmaps: false }, rt = (w, h, o) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { ...HF, ...o });
  const depthMat = new THREE.MeshDepthMaterial({ side: 2 }); depthMat.colorWrite = false;
  /* contact shading (ground-truth ambient occlusion) and light shafts, together at half size */
  const uA = { tD: { value: null }, iP: { value: new THREE.Matrix4() }, P: { value: new THREE.Matrix4() }, iV: { value: new THREE.Matrix4() }, px: { value: new THREE.Vector2() }, gFr: GU.gFr, tS: { value: blank }, mS: { value: new THREE.Matrix4() }, shaft: { value: 0 }, gN: GU.gN, gBc: GU.gBc, gBh: GU.gBh, sunV: { value: v3(0, 1, 0) }, eye: { value: v3(0, 0, 0) } };
  const mAO = pass(uA, `#include <packing>
uniform sampler2D tD,tS;uniform mat4 iP,P,iV,mS;uniform vec2 px;uniform float gFr,shaft;uniform int gN;uniform vec4 gBc[${GN}],gBh[${GN}];uniform vec3 sunV,eye;${IGN}
vec3 at(vec2 u){vec4 q=iP*vec4(u*2.-1.,texture2D(tD,u).r*2.-1.,1.);return q.xyz/q.w;}
void main(){float d=texture2D(tD,v).r;vec3 p=at(v);float n1=gIGN(gl_FragCoord.xy),ao=1.,sh=0.;
if(d<1.&&-p.z<45.){vec3 r=at(v+vec2(px.x,0.))-p,l=p-at(v-vec2(px.x,0.)),t=at(v+vec2(0.,px.y))-p,b=p-at(v-vec2(0.,px.y));vec3 N=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b)),V=normalize(-p);p+=N*.004*-p.z*.3;
float RD=.65,rad=min(.22,RD*P[1][1]*.5/-p.z);float vis=0.;float n2=fract(n1*7.13+.37);
for(int s=0;s<3;s++){float ph=(float(s)+n1)*1.0472;vec2 o=vec2(cos(ph),sin(ph));vec3 dv=vec3(o,0.),od=dv-dot(dv,V)*V,ax=normalize(cross(dv,V)),pn=N-ax*dot(N,ax);float ln=length(pn)+1e-5,cn=clamp(dot(pn,V)/ln,-1.,1.),n=sign(dot(od,pn))*acos(cn);float h0=cos(n+1.5708),h1=cos(n-1.5708),l0=h0,l1=h1;vec2 st=o*vec2(P[0][0]/P[1][1],1.)*rad;
for(int i=0;i<5;i++){float k=(float(i)+n2)/5.;k=k*k+.012;vec3 a=at(v+st*k)-p,c=at(v-st*k)-p;float da=length(a),dc=length(c);h1=max(h1,mix(l1,dot(a/da,V),clamp(1.6-da/RD*1.6,0.,1.)));h0=max(h0,mix(l0,dot(c/dc,V),clamp(1.6-dc/RD*1.6,0.,1.)));}
float a0=-acos(clamp(h0,-1.,1.)),a1=acos(clamp(h1,-1.,1.));a0=n+clamp(a0-n,-1.5708,1.5708);a1=n+clamp(a1-n,-1.5708,1.5708);float sn=sin(n);vis+=ln*.25*((cn+2.*a0*sn-cos(2.*a0-n))+(cn+2.*a1*sn-cos(2.*a1-n)));}
ao=clamp(vis/3.,0.03,1.);}
if(shaft>0.){vec3 w=(iV*vec4(p,1.)).xyz,dir=w-eye;float L=length(dir);dir/=L;L=min(L,16.);float ds=L/12.;float g=.62,c=dot(dir,sunV),ph=(1.-g*g)/pow(1.+g*g-2.*g*c,1.5)*.25+.1;for(int i=0;i<12;i++){vec3 q=eye+dir*ds*(float(i)+n1);vec4 s=mS*vec4(q,1.);if(min(s.x,s.y)<0.||max(s.x,s.y)>1.)continue;float lit=step(s.z-.0006,unpackRGBAToDepth(texture2D(tS,s.xy)));float den=.0016;for(int j=0;j<${GN};j++){if(j>=gN)break;if(all(lessThan(abs(q-gBc[j].xyz),gBh[j].xyz)))den=.02;}sh+=lit*den*ds;}sh*=ph*shaft;}
gl_FragColor=vec4(ao,d<1.?-p.z:900.,sh,1.);}`);
  const uB = { t: { value: null }, d: { value: new THREE.Vector2() } }, mBlur = pass(uB, `uniform sampler2D t;uniform vec2 d;void main(){vec4 c=texture2D(t,v);vec3 s=vec3(c.r,0.,c.b);vec2 w=vec2(1.);for(int i=-3;i<=3;i++){if(i==0)continue;vec4 q=texture2D(t,v+d*float(i));float g=exp(-float(i*i)*.12),k=g*max(0.,1.-abs(q.g-c.g)/(.05+c.g*.04));s.r+=q.r*k;w.x+=k;s.b+=q.b*g;w.y+=g;}gl_FragColor=vec4(s.r/w.x,c.g,s.b/w.y,1.);}`);
  /* bloom: shrink five times, then grow back */
  const uD = { t: { value: null }, p: { value: new THREE.Vector2() }, first: { value: 0 } }, mDown = pass(uD, `uniform sampler2D t;uniform vec2 p;uniform float first;vec3 g(vec2 o){vec3 c=min(texture2D(t,v+o*p).rgb,vec3(24.));return first>.5?c/(1.+max(c.r,max(c.g,c.b))*.5):c;}void main(){vec3 c=g(vec2(0.))*.25+(g(vec2(-1.,-1.))+g(vec2(1.,-1.))+g(vec2(-1.,1.))+g(vec2(1.,1.)))*.125+(g(vec2(-2.,0.))+g(vec2(2.,0.))+g(vec2(0.,-2.))+g(vec2(0.,2.)))*.0625;if(first>.5)c=c/(1.-min(max(c.r,max(c.g,c.b))*.5,.93));gl_FragColor=vec4(c,1.);}`);
  const uP = { t: { value: null }, p: { value: new THREE.Vector2() } }, mUp = pass(uP, `uniform sampler2D t;uniform vec2 p;vec3 g(float x,float y){return texture2D(t,v+vec2(x,y)*p).rgb;}void main(){gl_FragColor=vec4((g(0.,0.)*4.+(g(1.,0.)+g(-1.,0.)+g(0.,1.)+g(0.,-1.))*2.+g(1.,1.)+g(-1.,1.)+g(1.,-1.)+g(-1.,-1.))/16.*.85,1.);}`, { blending: THREE.AdditiveBlending, transparent: true });
  /* eye adaptation: one pixel holding how open the iris is */
  const uE = { t: { value: null }, o: { value: null }, k: { value: 1 }, lim: { value: new THREE.Vector2(.6, 2) }, wb: { value: .3 } }, mEye = pass(uE, `uniform sampler2D t,o;uniform float k,wb;uniform vec2 lim;void main(){float s=0.,w=0.;vec3 av=vec3(0.);for(int i=0;i<10;i++)for(int j=0;j<8;j++){vec2 u=(vec2(float(i),float(j))+.5)/vec2(10.,8.);float g=exp(-dot(u-.5,u-.5)*4.);vec3 q=min(texture2D(t,u).rgb,vec3(6.));float l=dot(q,vec3(.2126,.7152,.0722));s+=g*log2(l+.004);av+=q/(l+.02)*g;w+=g;}float e=clamp(pow(.33/exp2(s/w),.75),lim.x,lim.y);vec3 b=pow(clamp(vec3(1.)/max(av/w,.05),.5,2.),vec3(wb));b/=dot(b,vec3(.2126,.7152,.0722));vec4 p=texture2D(o,vec2(.5)),n=vec4(b,e);gl_FragColor=p.a>0.?mix(p,n,k):n;}`);
  const uF = { t: { value: null }, b: { value: null }, a: { value: null }, e: { value: null }, sunC: { value: new THREE.Color() }, ev: { value: 1 }, n: { value: 0 }, res: { value: new THREE.Vector2() }, vig: { value: 1 } }, mFin = pass(uF, `uniform sampler2D t,b,a,e;uniform vec3 sunC;uniform float ev,n,vig;uniform vec2 res;
/* half per-channel (fire goes yellow, not pink), half by brightness (paint keeps its colour) */
float sh(float x){return x<.55?x:.55+.45*(1.-exp(-(x-.55)/.45*.86))*1.02;}
vec3 tone(vec3 c){c=max(c,0.);vec3 a=vec3(sh(c.r),sh(c.g),sh(c.b));float p=max(c.r,max(c.g,c.b)),q=sh(p);vec3 b=c*(q/max(p,1e-4));b=mix(b,vec3(q),1.-1./(.12*max(0.,p-q)+1.));return min(mix(b,a,.6),1.);}
float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+n)*43758.5453);}
void main(){vec3 c=texture2D(t,v).rgb+texture2D(a,v).b*sunC;vec3 bl=texture2D(b,v).rgb;c=mix(c,bl*.42,.075);{vec4 y=texture2D(e,vec2(.5));c*=y.rgb*y.a*ev;}vec2 q=v-.5;c*=mix(1.,smoothstep(1.05,.2,length(q*vec2(1.,.86))),.32*vig);c=tone(c);float l=dot(c,vec3(.2126,.7152,.0722));c=mix(vec3(l),c,.95);c=mix(c,c*c*(3.-2.*c),.2);c=mix(c*vec3(.98,1.,1.035),c,smoothstep(.0,.5,l));c=mix(c*12.92,1.055*pow(max(c,vec3(.0031308)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v*res)-.5)*.014;gl_FragColor=vec4(c,1.);}`);
  const uC = { t: { value: null }, k: { value: 1 } }, mAdd = pass(uC, 'uniform sampler2D t;uniform float k;void main(){gl_FragColor=vec4(texture2D(t,v).rgb,1.)*k;}', { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });

  /* the light grid is worked out here, one pixel per point per direction, whenever lamps, openings or the sky change */
  const grid = rt(400, 240, {}); GU.gVol.value = blank; const mGrid = new THREE.ShaderMaterial({ uniforms: GU, depthTest: false, depthWrite: false, toneMapped: false, vertexShader: 'void main(){gl_Position=vec4(position.xy,0.,1.);}', defines: { ENVMAP_TYPE_CUBE_UV: 1, CUBEUV_TEXEL_WIDTH: '(1./768.)', CUBEUV_TEXEL_HEIGHT: '(1./1024.)', CUBEUV_MAX_MIP: '8.0' }, fragmentShader: `#include <common>
#include <cube_uv_reflection_fragment>
${G_FRAG.replace('varying vec3 vGW;', 'vec3 vGW;').replace('uniform sampler2D gVol;', '').replace(/\/\* the light grid[\s\S]*?(?=\/\* daylight)/, '')}
vec4 cub(int k,vec3 d){if(k==0)return textureCubeUV(gP0,d,1.);if(k==1)return textureCubeUV(gP1,d,1.);return textureCubeUV(gP2,d,1.);}
void main(){vec2 p=gl_FragCoord.xy;float row=floor(p.y/10.);int k=int(floor(row/6.)),f=int(mod(row,6.));vec3 q=vec3(mod(p.x,40.)/40.,(floor(p.x/40.)+.5)/10.,mod(p.y,10.)/10.);vec3 c=gVc,h=gVh;if(k<3){c=gBc[k].xyz;h=gBh[k].xyz-.09;}if(h.z>h.x)q.xz=q.zx;vGW=c+(q*2.-1.)*h;vec3 n=f==0?vec3(1.,0.,0.):f==1?vec3(-1.,0.,0.):f==2?vec3(0.,1.,0.):f==3?vec3(0.,-1.,0.):f==4?vec3(0.,0.,1.):vec3(0.,0.,-1.);
gIdx=k<3?k:gIn(vGW);if((k<3&&k>=gN)||(k==3&&gIdx>=0)){gl_FragColor=vec4(0.);return;}if(k==3)gIdx=-1;vec3 s=vec3(0.);
for(int i=0;i<${GL_};i++){if(i>=gLV)break;if(k==3&&i<gLN)continue;vec3 d=gLp[i].xyz-vGW;float r=max(length(d),.12);if(r>gLc[i].w)continue;float e=max(0.,dot(n,d/r))*pow(1.-r/gLc[i].w,1.6);if(e<=0.)continue;if(int(gLp[i].w)!=gIdx)e*=gPass(vGW,gLp[i].xyz,false);s+=gLc[i].rgb*e*2.;}
if(k<3)s+=cub(k,n).rgb*PI+gDay(n);gl_FragColor=vec4(min(s,vec3(60.)),1.);}` });
  G.gridRT = grid; G.bake = () => { GU.gVol.value = blank; blit(mGrid, grid); GU.gVol.value = grid.texture; };
  let T = null; const size = new THREE.Vector2(), eyes = [0, 1].map(() => rt(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); let eye = 0;
  function targets(w, h) {
    if (T && T.w === w && T.h === h) return T; if (T) T.all.forEach(q => { q.depthTexture?.dispose(); q.dispose(); });
    const hw = Math.ceil(w / 2), hh = Math.ceil(h / 2), dt = new THREE.DepthTexture(hw, hh, THREE.UnsignedIntType), pre = rt(hw, hh, { depthBuffer: true, type: THREE.UnsignedByteType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); pre.depthTexture = dt;
    const hdr = rt(w, h, { depthBuffer: true, samples: 4 }), a = rt(hw, hh), b = rt(hw, hh), mips = []; let x = w, y = h; for (let i = 0; i < 6; i++) { x = Math.max(4, x >> 1); y = Math.max(4, y >> 1); mips.push(rt(x, y)); }
    return T = { w, h, pre, hdr, a, b, mips, all: [pre, hdr, a, b, ...mips] };
  }
  /* ---------- what the light needs to know about the build ---------- */
  const LETS = { steel: 0, timber: 0, roll: 0, barn: 0, louvre: .45, port: .6, hatch: .25, glass: .8, french: .8, slider: .85, grid: .8, sash: .8, fixed: .9, sky: .9 };
  G.scan = function () {
    const n = GU.gN.value = Math.min(GN, S.boxes.length); S.boxes.forEach((b, i) => { if (i >= GN) return; const f = foot(b), y = b.lvl * H; GU.gBc.value[i].set(b.x, y + H / 2, b.z, 0); GU.gBh.value[i].set((f.x1 - f.x0) / 2 - .02, H / 2 - .02, (f.z1 - f.z0) / 2 - .02, 0); });
    let k = 0; S.openings.forEach(o => { if (!o.cut || k >= GO) return; const bi = S.boxes.findIndex(b => b.id === o.b); if (bi < 0 || bi >= n) return; const b = S.boxes[bi], F = faceW(b, o.f), c = onFace(F, o.u + o.w / 2, o.v + o.h / 2, -.06), joint = touching(b, o.f, o).length > 0, let_ = joint ? -1 : !o.ins || !o.ok ? 1 : LETS[o.ins] ?? 1; if (!let_) return; const e = v3(0, 0, 0).addScaledVector(F.u, o.w / 2 - .04).addScaledVector(F.v, o.h / 2 - .04); GU.gOc.value[k].set(c.x, c.y, c.z, bi); GU.gOh.value[k].set(Math.abs(e.x), Math.abs(e.y), Math.abs(e.z), o.w * o.h * .9); GU.gOa.value[k].set(Math.abs(F.n.x), Math.abs(F.n.y), Math.abs(F.n.z), let_); k++; }); GU.gON.value = k;
    let r = 0; const flat = (x0, z0, x1, z1) => { if (r < GR_) GU.gR.value[r++].set((x0 + x1) / 2, (z0 + z1) / 2, (x1 - x0) / 2 + .06, (z1 - z0) / 2 + .06); }; (S.decks || []).forEach(d => flat(d.x0, d.z0, d.x1, d.z1)); S.items.forEach(i => { if (i.b || i.y > .5) return; const s = ITEMS[i.t].size, a = i.r * Math.PI / 180, c = Math.abs(Math.cos(a)), q = Math.abs(Math.sin(a)), w = (c * s[0] + q * s[2]) / 2, d = (q * s[0] + c * s[2]) / 2; flat(i.x - w, i.z - d, i.x + w, i.z + d); }); GU.gRN.value = r; const bb = bounds(); GU.gVc.value.set((bb.min.x + bb.max.x) / 2, (bb.max.y + 1) / 2, (bb.min.z + bb.max.z) / 2); GU.gVh.value.set((bb.max.x - bb.min.x) / 2 + 4, (bb.max.y + 1) / 2, (bb.max.z - bb.min.z) / 2 + 4);
  };
  /* ---------- reflections: the sky for outdoors, one photograph per container for indoors ---------- */
  let pm, skyRT, cube, cam6, dirtyProbe = 0, dirtySky = 1; const probes = [], skyScene = new THREE.Scene(); let skyDome, skyFloor;
  G.sky = () => { if (!G.slow) dirtySky = 1; G.dirty(); }; G.dirty = () => { if (G.slow) { G.shade = 3; return; } dirtyProbe = 2 * GN; G.lamps = 1; G.shade = 3; }; G.shade = 3;   // shade: frames for which the sun's shadows still need redrawing
  function renewSky() { dirtySky = 0; if (!skyDome) { skyDome = new THREE.Mesh(dome.geometry, dome.material); skyFloor = new THREE.Mesh(new THREE.CircleGeometry(80, 24), new THREE.MeshBasicMaterial()); skyFloor.rotation.x = -Math.PI / 2; skyFloor.position.y = -2; skyScene.add(skyDome, skyFloor); } skyU.disc.value = 0; skyFloor.material.color.setRGB(GU.gGnd.value.x, GU.gGnd.value.y, GU.gGnd.value.z); const o = skyRT; skyRT = pm.fromScene(skyScene, .02, .1, 600); scene.environment = skyRT.texture; skyU.disc.value = 1; o?.dispose(); }
  function middle(b) {   // the emptiest spot along the middle of the room, at eye height
    const L = LEN[b.len], N = NODE.get(b.id); let best = -1, p = v3(0, 1.62, 0); for (const k of [0, .12, -.12, .22, -.22, .3, -.3]) { const x = k * L; let d = 9; S.items.forEach(i => { if (i.b !== b.id) return; const s = ITEMS[i.t].size; if (i.y + s[1] < 1.2 || i.y > H - .01) return; d = Math.min(d, Math.hypot(Math.max(0, Math.abs(i.x - x) - s[0] / 2), Math.max(0, Math.abs(i.z) - s[2] / 2))); }); d -= Math.abs(k) * .8; if (d > best) { best = d; p.x = x; } } return p.applyMatrix4(boxM(b)); }
  function renewProbe(i) {
    const b = S.boxes[i]; if (!b) return; if (!cube) { cube = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType, generateMipmaps: false }); cam6 = new THREE.CubeCamera(.08, 320, cube); cam6.children.forEach(c => { c.layers.set(0); c.layers.enable(1); }); }
    const was = view.cut, m = mode, ao = GU.gAOon.value, op = GU.gOpen.value; view.cut = false; applyView(); GU.gAOon.value = 0; GU.gOpen.value = 0; G.bake(); const p = middle(b); GU.gPp.value[i].set(p.x, p.y, p.z, 0); cam6.position.copy(p); dome.position.copy(p); cam6.update(R, scene);
    const o = probes[i]; probes[i] = pm.fromCubemap(cube.texture); GU['gP' + i].value = probes[i].texture; o?.dispose(); view.cut = was; G.grid = 1; applyView(); GU.gAOon.value = ao; GU.gOpen.value = op; dome.position.copy(camera.position);
  }
  G.settle = () => { G.scan(); if (dirtySky) renewSky(); while (dirtyProbe > 0) { dirtyProbe--; renewProbe(dirtyProbe % GN); } G.bake(); };
  /* ---------- a frame ---------- */
  let tick = 0, lastT = 0;
  G.init = r => { R = r; pm = new THREE.PMREMGenerator(R); R.shadowMap.autoUpdate = false; R.toneMapping = THREE.NoToneMapping; R.info.autoReset = false; camera.layers.enableAll(); ray.layers.enableAll(); };
  function draw(w, h) {   // everything up to the HDR picture
    const t = targets(w, h); GU.gRes.value.set(w, h); const hi = G.quality > .3; R.shadowMap.needsUpdate = false;
    camera.updateMatrixWorld(); if (hi) {
      camera.layers.set(0); scene.overrideMaterial = depthMat; const e = scene.environment, d = dome.visible; dome.visible = false; R.setRenderTarget(t.pre); R.render(scene, camera); scene.overrideMaterial = null; dome.visible = d; camera.layers.enableAll();
      uA.tD.value = t.pre.depthTexture; uA.iP.value.copy(camera.projectionMatrixInverse); uA.P.value.copy(camera.projectionMatrix); uA.iV.value.copy(camera.matrixWorld); uA.px.value.set(1 / t.a.width, 1 / t.a.height); uA.eye.value.copy(camera.position); uA.sunV.value.copy(sun.userData.dir); const sm = sun.shadow.map; uA.tS.value = sm ? sm.texture : blank; uA.mS.value.copy(sun.shadow.matrix); uA.shaft.value = sm && dayK > .05 && !view.cut ? 1 : 0;
      blit(mAO, t.a); uB.t.value = t.a.texture; uB.d.value.set(1.5 / t.a.width, 0); blit(mBlur, t.b); uB.t.value = t.b.texture; uB.d.value.set(0, 1.5 / t.a.height); blit(mBlur, t.a); GU.gAO.value = t.a.texture; uF.a.value = t.a.texture;
    } else uF.a.value = blank;
    GU.gAOon.value = hi ? 1 : 0; R.shadowMap.needsUpdate = true; sun.shadow.autoUpdate = false; if (G.shade > 0) { G.shade--; sun.shadow.needsUpdate = true; } R.setRenderTarget(t.hdr); R.render(scene, camera); GU.gAOon.value = 0; return t;
  }
  function finish(t, src, dst, dt) {   // the eye gets used to lamplight when you walk indoors; anywhere you choose or spray paint, colours stay true
    let s = src, w = t.w, h = t.h; t.mips.forEach((m, i) => { uD.t.value = s.texture; uD.p.value.set(1 / w, 1 / h); uD.first.value = i ? 0 : 1; blit(mDown, m); s = m; w = m.width; h = m.height; });
    uE.t.value = t.mips[3].texture; uE.o.value = eyes[eye].texture; uE.k.value = dt < 0 ? 1 : 1 - Math.exp(-dt * 2.2); const inn = mode === 'walk' || fp || film?.in; uE.lim.value.set(.5, inn ? 3.2 : 2.2 + (1 - dayK) * .8); uE.wb.value = (mode === 'walk' || film?.in) && !fp && GU.gBc.value.some((c, i) => i < GU.gN.value && Math.abs(camera.position.x - c.x) < GU.gBh.value[i].x && Math.abs(camera.position.y - c.y) < H / 2 && Math.abs(camera.position.z - c.z) < GU.gBh.value[i].z) ? .38 + .2 * dayK : 0; eye ^= 1; blit(mEye, eyes[eye]);
    for (let i = t.mips.length - 1; i > 0; i--) { const m = t.mips[i]; uP.t.value = m.texture; uP.p.value.set(1 / m.width, 1 / m.height); R.autoClear = false; blit(mUp, t.mips[i - 1]); R.autoClear = true; }
    uF.t.value = src.texture; uF.b.value = t.mips[0].texture; uF.e.value = eyes[eye].texture; uF.sunC.value.copy(sun.color).multiplyScalar(sun.intensity * 3.1); uF.ev.value = R.toneMappingExposure; uF.res.value.set(t.w, t.h); uF.vig.value = mode === 'walk' || fp ? 1 : .6; blit(mFin, dst);
  }
  G.render = (dt = .016) => {
    R.info.reset(); tick++; if (!CALM) GU.gT.value += dt; if (tick % 6 === 1) G.scan(); GU.gOpen.value += ((view.cut && mode !== 'walk' && !fp ? .5 : 0) - GU.gOpen.value) * Math.min(1, dt * 8);
    if (dirtySky) renewSky(); else if (dirtyProbe > 0 && tick > 2) { dirtyProbe--; renewProbe(dirtyProbe % GN); }
    if (G.grid || tick % 6 === 1) { G.grid = 0; G.bake(); }
    R.getDrawingBufferSize(size); const t = draw(size.x, size.y); uF.n.value = tick % 61; finish(t, t.hdr, null, dt); pace();
  };
  /* one frame of a film: n looks at it while the camera moves, which blurs motion the way a real shutter does. cut = the eye starts fresh */
  let film4 = null;
  G.shot = (w, h, cut, dt, n, move) => {
    R.info.reset(); tick++; if (!CALM) GU.gT.value += dt; G.scan(); const o = view.cut ? .5 : 0; GU.gOpen.value = cut ? o : GU.gOpen.value + (o - GU.gOpen.value) * Math.min(1, dt * 8); if (cut) G.settle(); else { if (dirtySky) renewSky(); if (dirtyProbe > 0) { dirtyProbe--; renewProbe(dirtyProbe % GN); } G.bake(); } G.shade = Math.max(1, G.shade ? 1 : 0); G.grid = 0;
    if (!film4 || film4.width !== w || film4.height !== h) { film4?.dispose(); film4 = rt(w, h, { type: THREE.HalfFloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); } R.setRenderTarget(film4); R.setClearColor(0, 0); R.clear(); let t; for (let i = 0; i < n; i++) { GU.gFr.value = i; move((i + 1) / n); camera.setViewOffset(w, h, (i * .618 + .5) % 1 - .5, (i * .381 + .25) % 1 - .5, w, h); t = draw(w, h); uC.t.value = t.hdr.texture; uC.k.value = 1 / n; R.autoClear = false; blit(mAdd, film4); R.autoClear = true; }
    camera.clearViewOffset(); GU.gFr.value = 0; uF.n.value = tick % 61; finish(t, film4, null, cut ? -1 : dt); R.setRenderTarget(null);
  };
  /* one photo: n frames, each through a different part of the lens and lit from a different part of the sun */
  G.still = (w, h, n, lens = 0) => {
    G.settle(); const p0 = camera.position.clone(), q0 = camera.quaternion.clone(), acc = rt(w, h, { type: THREE.FloatType, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); let fd = 0; if (lens) { ray.setFromCamera(new THREE.Vector2(0, -.05), camera); const s = ray.intersectObjects([...NODE.values()].map(q => q.root).concat(yardItems), true).find(q => shown(q.object) && !q.object.material.defines?.GLASSY); fd = clamp(s ? s.distance : 8, .5, 12); lens *= clamp(fd / 3, .35, 1.3); }
    R.setRenderTarget(acc); R.setClearColor(0, 0); R.clear(); let t; const X = v3(1, 0, 0).applyQuaternion(q0), Y = v3(0, 1, 0).applyQuaternion(q0), Z = v3(0, 0, -1).applyQuaternion(q0), foc = p0.clone().addScaledVector(Z, fd), hal = (i, b) => { let f = 1, r = 0; while (i > 0) { f /= b; r += f * (i % b); i = Math.floor(i / b); } return r; };
    for (let i = 0; i < n; i++) { GU.gFr.value = i; if (!i) G.shade = 1; if (n > 1) camera.setViewOffset(w, h, hal(i + 1, 2) - .5, hal(i + 1, 3) - .5, w, h); if (lens) { const a = i * 2.39996, r = Math.sqrt((i + .5) / n) * lens; camera.position.copy(p0).addScaledVector(X, Math.cos(a) * r).addScaledVector(Y, Math.sin(a) * r); const m = new THREE.Matrix4().lookAt(camera.position, foc, Y); camera.quaternion.setFromRotationMatrix(m); } t = draw(w, h); uC.t.value = t.hdr.texture; uC.k.value = 1 / n; R.autoClear = false; blit(mAdd, acc); R.autoClear = true; }
    camera.clearViewOffset(); camera.position.copy(p0); camera.quaternion.copy(q0); GU.gFr.value = 0; const keep = eye; finish(t, acc, null, -1); eyes[eye ^ 1].texture; acc.dispose(); R.setRenderTarget(null);
  };
  /* ---------- keeping it smooth: drop the resolution a little when frames run late ---------- */
  let win = [], held = 0, tried = null, prev = 0; G.scale = 1;
  function pace() { const now = performance.now(), d = now - prev; prev = now; if (d > 250 || G.fixed) { win = []; return; } win.push(d); if (win.length < 45) return; win.sort((a, b) => a - b); const med = win[22]; win = []; G.ms = med; if (held-- > 0) return;
    if (tried) { if (med > tried.ms * .93) { G.scale = tried.s; G.quality = tried.q; held = 1e9; resize(); tried = null; return; } tried = null; }   // no faster, so the screen itself sets the pace
    if (med > 21) { tried = { ms: med, s: G.scale, q: G.quality }; if (G.scale > .55) G.scale = Math.max(.5, G.scale * .82); else if (G.quality > .3) G.quality = .3; else { tried = null; held = 60; return; } resize(); } }
  return G;
})();
