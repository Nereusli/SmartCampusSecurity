export default `
#version 300 es
precision highp float;
precision highp int;

// 声明颜色纹理（当前屏幕渲染内容）
uniform sampler2D colorTexture;
// 当前像素的纹理坐标（范围0.0~1.0）
in vec2 v_textureCoordinates;
// 帧数（需要由应用传入）
uniform float u_frameNumber;
// 屏幕分辨率（需要由应用传入）
uniform vec2 u_resolution;

// 定义输出颜色
out vec4 fragColor;
 
void main() {
    float snow = 0.0; // 存储雪花强度的变量
 
    // 获取屏幕分辨率
    vec2 iResolution = u_resolution;
    
    // 计算时间（帧数转秒，60帧对应1秒）
    float iTime = u_frameNumber / 60.0;
    
    // 创建纵向渐变效果（屏幕上方更亮）
    float gradient = (1.0 - gl_FragCoord.y / iResolution.x) * 0.4;
    
    // 生成基于像素坐标的随机数（用于雪花细节）
    float random = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453);
 
    // 外层循环：生成6种不同形态的雪花
    for(int k = 0; k < 6; k++) {
        // 内层循环：每层生成12组雪花
        for(int i = 0; i < 12; i++) {
            // 计算当前雪花的单元格大小（基础2.0，每层增加3.0）
            float cellSize = 2.0 + float(i) * 3.0;
            
            // 计算下落速度（基础0.3，叠加正弦波动）
            float downSpeed = 0.3 + (sin(iTime*0.4 + float(k+i*20)) + 1.0) * 0.00008;
            
            // 计算UV坐标（标准化到0~1范围）
            vec2 uv = gl_FragCoord.xy / iResolution.x;
            
            // 添加横向飘动效果（用正弦函数制造左右摆动）
            uv.x += 0.01 * sin(iTime*0.6 + float(k*6185) + float(i)) * (5.0/float(i));
            // 添加纵向下落效果（随时间向下移动）
            uv.y += downSpeed * (iTime + float(k*1352)) * (1.0/float(i));
            
            uv *= 2.0; // 增加UV密度（使雪花更密集）
            
            // 将UV坐标离散化为网格（每个雪花对应一个网格）
            vec2 uvStep = ceil(uv * cellSize - vec2(0.5)) / cellSize;
            
            // 生成基于网格坐标的随机偏移量（模拟雪花位置变化）
            float x = fract(sin(dot(uvStep, vec2(12.9898+float(k)*12.0, 78.233+float(k)*315.156)))
                     * 43758.5453 + float(k)*12.0) - 0.5;
            float y = fract(sin(dot(uvStep, vec2(62.2364+float(k)*23.0, 94.674+float(k)*95.0)))
                     * 62159.8432 + float(k)*12.0) - 0.5;
 
            // 计算随机运动幅度（随时间变化）
            float randomMagnitude1 = sin(iTime*2.5) * 0.7 / cellSize;
            float randomMagnitude2 = cos(iTime*2.5) * 0.7 / cellSize;
            
            // 计算当前像素到雪花中心的距离
            vec2 snowPos = uvStep.xy + vec2(x*sin(y), y)*randomMagnitude1 + vec2(y, x)*randomMagnitude2;
            float d = 5.0 * distance(snowPos, uv.xy);
 
            // 生成遮挡判断值（决定是否绘制雪花）
            float omiVal = fract(sin(dot(uvStep, vec2(32.4691, 94.615))) * 31572.1684);
            
            // 仅8%的像素生成雪花（稀疏分布）
            if(omiVal < 0.08) {
                // 计算雪花强度（距离越近强度越高）
                float newd = (x + 1.0) * 0.4 * clamp(1.9 - d*(15.0+x*6.3)*(cellSize/1.4), 0.0, 1.0);
                snow += newd; // 累加到总雪量
            }
        }
    }
 
    // 获取原始场景颜色
    vec4 picColor = texture(colorTexture, v_textureCoordinates);
    
    // 生成最终雪颜色（叠加随机噪点）
    vec4 snowColor = vec4(snow) + random * 0.01;
    
    // 混合原始画面和雪效果（50%混合比例）
    fragColor = mix(picColor, snowColor, 0.5);
}
`;