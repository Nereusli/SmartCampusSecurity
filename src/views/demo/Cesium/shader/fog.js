export default `
#version 300 es
precision highp float;
precision highp int;

// 声明颜色纹理（存储当前屏幕渲染的画面）
uniform sampler2D colorTexture;
// 当前像素的纹理坐标（范围0.0~1.0）
in vec2 v_textureCoordinates;
// 声明深度纹理（存储每个像素的深度值）
uniform sampler2D depthTexture;
// 雾的颜色（由外部传入，格式RGB）
uniform vec3 u_fogColor;
// 雾效开始的距离（离相机多近开始起雾）
uniform float u_far;
// 雾效结束的距离（离相机多远完全被雾遮盖）
uniform float u_near;

// 定义输出颜色
out vec4 fragColor;
 
// 计算当前像素到相机的距离
float calFragDistance(){
    // 从深度纹理获取当前像素的深度颜色值（RGBA格式存储的深度信息）
    vec4 depthColor = texture(depthTexture, v_textureCoordinates);
    
    // 将深度颜色值转换为实际深度值（0.0~1.0，0=最近，1=最远）
    float depth = texture(depthTexture, v_textureCoordinates).r; // 直接获取红色通道作为深度
    
    // 将屏幕坐标转换为相机坐标系坐标（得到三维空间中的位置）
    // gl_FragCoord.xy是当前像素在屏幕的位置（如(512,512)）
    // 返回的eyeCoordinates是相机坐标系下的坐标（x,y,z,w）
    vec4 eyeCoordinates = czm_windowToEyeCoordinates(gl_FragCoord.xy, depth);
    
    // （注释说明用，实际未使用）将相机坐标转换为世界坐标的示例
    // vec4 worldPosition = czm_inverseView * eyeCoordinates;
    
    // 计算实际距离：相机坐标系中z轴方向的距离（负号因为相机看向-z方向）
    // eyeCoordinates.w 用于处理透视投影的齐次坐标
    return -eyeCoordinates.z / eyeCoordinates.w; // 得到实际物理距离
}
 
// 计算雾化强度（0.0=无雾，1.0=完全被雾遮盖）
float calFogRate(float fragDistance){
    // 线性雾化公式：（当前距离-雾开始距离）/(雾结束距离-雾开始距离)
    // clamp限制结果在0.0~1.0之间
    return clamp(
        (fragDistance - u_near) / (u_far - u_near), 
        0.0, 
        1.0
    );
}
 
// 主函数：处理每个像素的颜色
void main(){
    // 步骤1：计算当前像素到相机的距离
    float fragDistance = calFragDistance();
    
    // 步骤2：计算雾的混合比例（0.0=显示原色，1.0=完全显示雾色）
    float fogRate = calFogRate(fragDistance);
    
    // 获取当前像素的原始颜色（从颜色纹理采样）
    vec4 picColor = texture(colorTexture, v_textureCoordinates);
    
    // 步骤3：混合原始颜色和雾色（根据雾化比例）
    // mix(a,b,ratio) = a*(1-ratio) + b*ratio
    fragColor = mix(
        picColor,                // 原始场景颜色
        vec4(u_fogColor, 1.0),   // 雾的颜色（alpha固定为1）
        fogRate                  // 混合比例
    );
}
`;