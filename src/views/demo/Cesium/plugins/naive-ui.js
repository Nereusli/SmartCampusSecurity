import { createApp } from 'vue';
import {
  create,
  NButton,
  NIcon,
  NPopover,
  NSelect,
  NSpace,
  NCheckbox,
  NButtonGroup,
  NConfigProvider,
  NMessageProvider,
} from 'naive-ui';

// 创建一个包含你需要的全局组件的naive-ui插件
const naive = create({
  components: [
    NButton,
    NIcon,
    NPopover,
    NSelect,
    NSpace,
    NCheckbox,
    NButtonGroup,
    NConfigProvider,
    NMessageProvider
  ]
});

// 导出一个安装函数
export default {
  install: (app) => {
    app.use(naive);
  }
};
