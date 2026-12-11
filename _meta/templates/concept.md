---
id: hcia-example-concept
title: 示例：一个独立的协议知识点
type: concept
level: hcia
domain: switching
order: 1
protocols: []
platform: all
symptoms: []
related:
  labs: []
  runbooks: []
status: draft
---

# 一句话结论

先用 2 到 4 句话说清这个知识点解决什么问题、核心机制是什么。

## 控制面机制

说明设备如何学习、计算或传播状态。必要时用 Mermaid 图解释状态变化。

## 数据面与报文路径

从报文进入设备开始，逐跳说明查表、匹配、封装、转发和回程。

## 华为 VRP 行为与考试易错点

区分协议标准、华为设备行为和常见考试误区。版本差异必须注明设备系列与 VRP 版本。

## 验证命令

每组命令前说明设备、视图、检查目的和关键字段。命令块只放可执行命令；中文解释写在代码块外，避免复制时误执行注释。

~~~text
display example
~~~

预期结果：写明正常状态、关键字段以及异常时的下一步检查方向。

## 关联内容

关联实验卡和现象排障 SOP，使用 Frontmatter related 字段维护机器可读关系。
