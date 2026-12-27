# 小满与阿墨 · 角色制作记录

本版游戏由 Canvas 2D 绘制。以下为早期制作记录，六组分帧随源码附带，实际选用清单见 stage/assets.cjs。新序幕见 memory/source.md。

|册|内容|
|---|---|
|move|idle、blink、crouch、jump、walk1–4、run1–4、apex、fall、land、look|
|act|swim1–4、climb1–4、sill1–4、sit、rest、hold、hug|
|story|pick1–4、grab、lift、fill、keep、gentle、alarm、tears、firm、dawn、fear、smile、relief|
|power|sprint1–4、dive1–4、fly1–4、ashIdle、ashRun、ashJump、ashFall|
|amo|curious、happy、proud、scared、worried、weakSmile、calm、idle、full、dry、half、scatter、drop、dawn、cat、flower|
|forms|stairs、bridge、highJump、springDown、boots、wind、gills、wings、flower、hand、cat、drop、wingsUp、wingsDown、bottle、open|

## 原图生成记录

使用内置 imagegen，在已选水墨预览基础上生成透明四行四列素材。后续小满图集参考第一张动作表。以下为分册提示词概要。

- 通用要求为独立透明图块、均匀间距、无背景文字，黑墨干笔、米白填色、仅朱砂发带。小满黑短发小发髻、束袖素衣、墨渍、深灰围裙、布鞋、腰挂带塞墨瓶。
- move 按行绘制站立与起跳、走、跑、腾空与回头。act 绘制横向游泳、背面攀梯、侧身翻窗、坐和抱。story 绘制拾墨、取瓶与收墨、两排含烟灰的神情特写。power 绘制墨靴疾跑、墨鳃潜水、墨翼飞行和火场姿势。
- amo 只用两只白眼与墨形表达情绪，无嘴、无肢体、无衣物。绘制两排神情、褪墨阶段、最后一滴和回墨等。forms 将阶、桥、弹簧、靴、风、鳃、翼、花、手、猫、墨滴和开闭瓶独立绘制。

