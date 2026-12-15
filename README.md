# 华为 AI 方向机考练习题 · 知识卡

> A free study site of **140 knowledge cards** distilled from Huawei AI-track exam practice questions. Each card explains one concept with diagrams, formulas, a worked example and common pitfalls. Content is in Chinese. The site code and the cards are public; questions are not included — the quiz works only after you import your own question-bank file into your browser.

**在线使用：<https://simonshi-stu.github.io/huawei-ai-exam-notes/>**（打开即用，不用注册，手机也能看）

## 这是什么

把华为 AI 方向机考练习题背后的考点整理成 **140 张知识卡**。题目只是入口，重点是把知识点讲清楚：

- **一句话结论**：先知道结论是什么
- **图解**：曲线、分布、网络结构画出来看
- **公式与手算**：带一个能心算验证的小例子，算到最终数值
- **常见错误说法**：经典易错点，逐条说明错在哪
- **常见考法、延伸问题、自测题**：往下多问一层，并附带折叠答案
- **考过这张卡的题**：列出考到它的题号，看得出这个知识点考得多不多

9 个分类：线性代数（13 张）、概率统计（18）、数值计算（14）、优化方法（4）、经典机器学习（25）、模型评估（8）、深度学习基础（15）、网络结构（12）、大模型与工程（31）。

网站代码和知识卡是公开的。**题目不随网站提供**：题干、选项、答案和解析都不在这个仓库里。需要你自己有题库文件，导入到浏览器后才能刷题。

## 网站功能

| 功能 | 说明 |
|---|---|
| 知识卡 | 按分类浏览，考得多的排前面；卡内有目录，同分类可以上一张、下一张 |
| 考过几次 | 每张卡标出考过几次，底部列出考到它的题号（导入题库后显示题干） |
| 全站搜索 | 按卡片标题、标签搜 |
| 刷题 | 导入自己的题库文件后可用：题目目录和筛选、按场次或知识点刷题、随机一题、同知识点再来一题、把握度、复习状态、统计 |
| 题库 | 「题库」页导入题库文件，存在你自己的浏览器里（IndexedDB），不上传；可以重新导入或清除 |
| 作答记录 | 存在浏览器的 localStorage，可以导出备份、在别的浏览器导入 |

没有题库文件时，题目目录照常列出题号、题型和知识点，题干一栏显示「导入题库后显示」，刷题页提示去导入。

## 本地部署

这个仓库就是构建好的完整网站（纯 HTML、CSS、JS，没有后端，公式字体和图表库都已打包，不依赖外网）。下载下来就能离线用：

**方式一：直接打开文件**

在仓库页面点 **Code → Download ZIP**，解压后双击 `index.html`。

**方式二：用本地静态服务器**

```bash
git clone https://github.com/simonshi-stu/huawei-ai-exam-notes.git
cd huawei-ai-exam-notes
npx --yes http-server -p 8080 -c-1
```

然后浏览器打开 <http://localhost:8080/>。装了 Python 的话也可以用 `python -m http.server 8080`。

> 说明：本仓库只包含构建产物。生成网站用的知识卡 Markdown 源文件和构建脚本暂未公开。

## 内容与可信度

- 讲解内容为个人学习笔记，由 AI 辅助写卡和画图，经过自动校验和人工抽检，**不是官方资料**。

## 目录结构

```
index.html            首页
search.html           全站搜索
q1/                   机考练习栏目
  index.html          栏目首页
  problems.html       题目目录（没有题库时只有题号和知识点）
  quiz.html           刷题
  stats.html          统计、做题本
  bank.html           题库：导入、重新导入、清除；作答记录的导出导入
  qindex.js           题目索引：每题只有编号、日期、题序、题型、分值、所属知识卡
  category/           知识卡目录和 9 个分类页
  cards/              140 张知识卡（cards/assets/ 下是配图）
ai-apps/              项目实作栏目
assets/               样式、脚本、KaTeX 字体、mermaid、搜索索引
```

## 许可 / License

- **讲解内容**（知识卡文字、讲解、图解与配图、自测题）为个人学习笔记，采用 [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh-hans)：可以转载和改编，但要署名 simonshi-stu、不能商用、改编后以同样方式共享。
- **网站代码**（HTML 模板、样式和脚本）采用 MIT 许可。

The explanatory content (cards, explanations, diagrams) is personal study notes licensed under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/); the website code is MIT. See [LICENSE](LICENSE).

本站与华为公司无任何关联。
