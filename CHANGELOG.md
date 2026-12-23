# 版本记录

## 2.1.0 · 2026-12-24

- 新增可选 layout 属性，支持横向滚动、蛇形折行、同向折行、纵向时间轴和自动布局。默认使用 scroll。
- 横向溢出时支持拖动、滑块、左右滚动和定位当前节点。切换布局保留各分支已选轮次。
- 提供 FlowLayout 类型和[布局切换演示](https://niebindevelop.github.io/flownode-vue3/?sample=SC20261204&layout=snake)。三个业务参数不变。

## 2.0.1 · 2026-12-23

- 更新 GitHub 仓库、问题反馈、演示站和示例链接，同步 README 与 MIT 署名。组件接口和数据结构保持不变。

## 2.0.0 · 2026-12-23

- 统一使用 FlowProgress 的 template、status、data 三个参数，支持默认和具名导入。
- 提供订单补件、设备报修和作业进度共六个独立 JSON 示例，演示站支持按场景分享链接。
- 公开入口和示例路径发生变化。升级前请核对 [接入文档](README.md)。历史源码、示例与对应说明保存在 [GitHub Releases](https://github.com/niebinDevelop/flownode-vue3/releases)。
