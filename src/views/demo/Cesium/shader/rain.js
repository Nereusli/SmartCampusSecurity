export default `
#version 300 es
precision highp float;
precision highp int;

// 声明颜色纹理（当前屏幕渲染内容）
uniform sampler2D colorTexture;
// 控制雨速的变量（由外部传入）
uniform float rainSpeed; 
// 控制雨滴大小的变量（由外部传入）
uniform float rainSize;
// 当前像素的纹理坐标（范围0.0~1.0）
in vec2 v_textureCoordinates;
// 帧数（需要由应用传入）
uniform float u_frameNumber;

// 定义输出颜色
out vec4 fragColor;

// 生成伪随机数的哈希函数（输入数字返回0~1之间的随机值）
float hash(float x) {
    return fract(sin(x * 133.3) * 13.13); // 通过正弦函数生成随机数，取小数部分
}

// 另一种伪随机数生成方法（不同种子）
float rand(float x) {
    return fract(sin(x) * 75154.32912); // fract取小数部分保证结果在0~1
}

// 三维随机数生成（输入三维坐标返回0~1的随机值）
float rand3d(vec3 x) {
    return fract(375.10297 * sin(dot(x, vec3(103.0139, 227.0595, 31.05914))));
}

// 一维噪声生成（在整数点之间插值）
float noise(float x) {
    float i = floor(x); // 取整数部分
    float a = rand(i), b = rand(i + 1.); // 获取相邻整数点的随机值
    float f = x - i; // 小数部分作为插值系数
    return mix(a, b, f); // 线性插值得到平滑噪声
}

// 一维Perlin噪声（分形噪声叠加）
float perlin(float x) {
    float r = 0., s = 1., w = 1.;
    for(int i = 0; i < 6; i++) { // 叠加6层不同频率的噪声
        s *= 2.0; // 频率倍增（更细的细节）
        w *= 0.5; // 振幅减半（高层细节影响更小）
        r += w * noise(s * x); // 累加各层噪声
    }
    return r;
}

// 三维噪声生成（在3D网格点之间插值）
float noise3d(vec3 x) {
    vec3 i = floor(x); // 三维网格整数坐标
    // 获取8个相邻网格点的随机值
    float i000 = rand3d(i + vec3(0., 0., 0.));
    float i001 = rand3d(i + vec3(0., 0., 1.));
    float i010 = rand3d(i + vec3(0., 1., 0.));
    float i011 = rand3d(i + vec3(0., 1., 1.));
    float i100 = rand3d(i + vec3(1., 0., 0.));
    float i101 = rand3d(i + vec3(1., 0., 1.));
    float i110 = rand3d(i + vec3(1., 1., 0.));
    float i111 = rand3d(i + vec3(1., 1., 1.));
    
    vec3 f = x - i; // 小数部分作为插值系数
    // 三维线性插值过程
    return mix(
        mix(
            mix(i000, i001, f.z), // Z方向插值
            mix(i010, i011, f.z),
            f.y                   // Y方向插值
        ),
        mix(
            mix(i100, i101, f.z),
            mix(i110, i111, f.z),
            f.y
        ),
        f.x                       // X方向插值
    );
}

// 三维Perlin噪声（分形叠加）
float perlin3d(vec3 x) {
    float r = 0.0;
    float w = 1.0, s = 1.0;
    for(int i = 0; i < 5; i++) { // 叠加5层噪声
        w *= 0.5;   // 振幅递减
        s *= 2.0;   // 频率递增
        r += w * noise3d(s * x); // 累加各层噪声
    }
    return r;
}

// 生成闪电路径的形状（基于Perlin噪声）
float f(float y) {
    float w = 0.4; // 路径基础宽度
    return w * (perlin(2. * y) - 0.5); // 使用噪声制造路径扭曲
}

// 绘制闪电路径的核心函数
float plot(vec2 p, float d, bool thicker) {
    if(thicker)
        // 增加路径厚度：计算垂直方向的变化率
        d += 5. * abs(f(p.y + 0.001) - f(p.y));
    // 使用smoothstep生成平滑过渡的边缘
    return smoothstep(d, 0., abs(f(p.y) - p.x));
}

// 渲染闪电效果的核心函数
vec3 render(vec2 uv) {
    // 计算基于帧数的时间（120帧对应1秒）
    float iTime = u_frameNumber / 120.;
    float x = iTime + 0.1; // 时间推进

    // 闪电参数设置
    float m = 0.25; // 闪电单次持续时间上限
    float i = floor(x / m); // 计算当前是第几次闪电
    float f = x / m - i;    // 当前次闪电的进度（0~1）
    float k = 0.4;          // 闪电发生频率阈值
    
    float n = noise(i);     // 随机决定是否触发闪电
    float t = ceil(n - k);  // 是否满足触发条件（0或1）
    float d = max(0., n - k) / (1. - k); // 计算可见持续时间
    float o = ceil(t - f - (1. - d));    // 判断当前是否在可见时间段
    
    // 闪电效果计算
    float lightning = 0.0;
    if(o == 1.) { // 如果当前需要显示闪电
        vec2 uv2 = uv;
        uv2.y += i * 2.;    // 纵向偏移生成不同形态
        float p = (noise(i + 10.) - 0.5) * 2.; // 随机横向位置
        uv2.x -= p;         // 应用横向偏移

        // 计算三种不同宽度的闪电效果
        float strike = plot(uv2, 0.01, true);  // 核心闪电
        float glow = plot(uv2, 0.04, false);   // 内层辉光
        float glow2 = plot(uv2, 1.5, false);   // 外层辉光

        // 组合效果
        lightning = strike * 0.4 + glow * 0.15; 
        lightning += glow2 * 0.3; // 添加外层辉光
        
        // 根据高度渐隐
        float h = noise(i + 5.); // 随机高度参数
        lightning *= smoothstep(h, h + 0.05, 
            uv.y + perlin(1.2 * uv.x + 4. * h) * 0.03);
    }
    return vec3(lightning); // 返回闪电颜色
}
 
void main() {
    // 计算时间（帧数转秒，并应用雨速系数）
    float time = (u_frameNumber / 60.0) * rainSpeed;
    
    // 获取屏幕分辨率（使用gl_FragCoord.xy获取当前像素位置）
    vec2 resolution = vec2(1024.0, 768.0); // 默认分辨率，实际应由uniform传入
    
    // 将像素坐标转换为标准化坐标（-1~1范围）
    vec2 uv = (gl_FragCoord.xy * 2. - resolution.xy) / min(resolution.x, resolution.y);
    uv *= rainSize; // 应用雨滴大小参数
    
    vec3 c = vec3(.6, .7, .8); // 基础雨滴颜色（青蓝色）

    // 创建旋转矩阵（使雨滴倾斜）
    float angle = -0.5; // 倾斜角度
    float sinA = sin(angle), cosA = cos(angle);
    uv *= mat2(cosA, -sinA, sinA, cosA); // 应用旋转
    
    // 生成雨滴图案
    float v = 1. - sin(hash(floor(uv.x * 400.)) * 400.); // 纵向条纹
    float b = clamp(abs(sin(15. * time * v + uv.y * 5.)) - 0.95, 0., 1.) * 4.;
    c *= v * b; // 组合得到雨滴颜色

    // 获取原始场景颜色
    vec4 picCol = texture(colorTexture, v_textureCoordinates);
    
    // 计算闪电效果
    vec2 thunderUV = gl_FragCoord.xy / resolution.xy; // 标准化坐标
    thunderUV.x = 2. * thunderUV.x - 1.;              // 转换到-1~1范围
    thunderUV.x *= resolution.x / resolution.y;       // 修正宽高比
    vec3 thunder = render(thunderUV);                 // 生成闪电颜色

    // 最终颜色混合（50%透明度混合雨幕，叠加闪电）
    fragColor = mix(picCol, vec4(c, 1.), 0.5) + vec4(thunder, 1.);
}
`;