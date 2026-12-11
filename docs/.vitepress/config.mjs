import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vitepress";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const sidebarPath = path.resolve(__dirname, "generated-sidebar.json");
const sidebar = fs.existsSync(sidebarPath)
  ? JSON.parse(fs.readFileSync(sidebarPath, "utf-8"))
  : [];

export default defineConfig({
  lang: "zh-CN",
  title: "Huawei Datacom 蓝图",
  description: "报文数据流、逐字段封装解析、故障拦截与带中文注释的华为 VRP 5/8 知识站",
  base: "/huawei-network-engineer/",
  appearance: "dark",
  cleanUrls: true,
  lastUpdated: true,
  srcExclude: ["superpowers/**", "VITEPRESS-KIT.md", "_templates/topic-template.md"],
  ignoreDeadLinks: [/\/posters\/.*\.html$/],
  themeConfig: {
    siteTitle: "小冷数通蓝图",
    nav: [
      { text: "首页", link: "/" },
      { text: "HCIA", link: "/hcia/" },
      { text: "HCIP", link: "/hcip/" },
      { text: "HCIE", link: "/hcie/" },
      { text: "动态海报", link: "/posters/" },
      { text: "排障速查", link: "/runbooks/" },
      { text: "文档规范", link: "/_templates/doc-schema" }
    ],
    sidebar,
    outline: {
      level: [2, 3],
      label: "本页目录"
    },
    search: {
      provider: "local",
      options: {
        translations: {
          button: {
            buttonText: "搜索协议 / 字段 / VRP 命令",
            buttonAriaLabel: "搜索文档"
          },
          modal: {
            noResultsText: "未找到匹配条目",
            resetButtonTitle: "清空搜索条件",
            footer: {
              selectText: "打开",
              navigateText: "切换",
              closeText: "关闭"
            }
          }
        }
      }
    },
    docFooter: {
      prev: "上一篇",
      next: "下一篇"
    },
    lastUpdated: {
      text: "最近更新"
    },
    socialLinks: [
      { icon: "github", link: "https://github.com/xiaolengWangWang/huawei-network-engineer" }
    ],
    footer: {
      message: "小冷数通视觉蓝图 · 统一五段式标准 · 纯华为 VRP 语法",
      copyright: "xiaolengWangWang / huawei-network-engineer"
    }
  }
});
