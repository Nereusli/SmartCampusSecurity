const express = require('express');
const axios = require('axios');
const cors = require('cors');
const dotenv = require('dotenv');

// 加载环境变量
dotenv.config({ path: '../.env.local' });

const app = express();
app.use(cors());
app.use(express.json());

// 高德地图 API 密钥
const AMAP_KEY = process.env.VITE_AMAP_KEY;
const AMAP_API_BASE = 'https://restapi.amap.com/v3';

if (!AMAP_KEY) {
  console.error('错误：未找到高德地图 API 密钥');
  process.exit(1);
}

// 地理编码代理
app.get('/api/geocode', async (req, res) => {
  try {
    const { address } = req.query;
    if (!address) {
      return res.status(400).json({ success: false, message: '缺少必要参数 address' });
    }

    const response = await axios.get(`${AMAP_API_BASE}/geocode/geo`, {
      params: {
        address,
        key: AMAP_KEY
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('地理编码请求失败:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// 逆地理编码代理
app.get('/api/regeocode', async (req, res) => {
  try {
    const { location } = req.query;
    if (!location) {
      return res.status(400).json({ success: false, message: '缺少必要参数 location' });
    }

    const response = await axios.get(`${AMAP_API_BASE}/geocode/regeo`, {
      params: {
        location,
        key: AMAP_KEY,
        extensions: 'all'
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('逆地理编码请求失败:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// 路径规划代理
app.get('/api/route/:type', async (req, res) => {
  try {
    const { type } = req.params;
    const { origin, destination } = req.query;
    
    if (!origin || !destination) {
      return res.status(400).json({ success: false, message: '缺少必要参数 origin 或 destination' });
    }

    const response = await axios.get(`${AMAP_API_BASE}/direction/${type}`, {
      params: {
        origin,
        destination,
        key: AMAP_KEY,
        extensions: 'all'
      }
    });

    res.json(response.data);
  } catch (error) {
    console.error('路径规划请求失败:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

// POI 搜索代理
app.get('/api/search/poi', async (req, res) => {
  try {
    const params = {
      ...req.query,
      key: AMAP_KEY,
      extensions: 'all'
    };

    const response = await axios.get(`${AMAP_API_BASE}/place/text`, { params });
    res.json(response.data);
  } catch (error) {
    console.error('POI 搜索请求失败:', error);
    res.status(500).json({ success: false, message: '服务器错误' });
  }
});

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`API 代理服务器正在端口 ${PORT} 上运行`);
});
