// 种子数据：让平台第一次打开就有真实、可逛、可交易的旧书市集。
// 时间均以「距现在多少小时」表达，每次重置数据库都会生成相对新鲜的动态。

export const seedUsers = [
  {
    account: 'buyer@shijuan.cn',
    password: '123456',
    nickname: '小拾',
    role: 'buyer',
    canSell: 0,
    avatarColor: '#C25A38',
    city: '上海',
    bio: '喜欢在旧书里遇见前一位读者的批注。',
  },
  {
    account: 'seller@shijuan.cn',
    password: '123456',
    nickname: '林溪旧书铺',
    role: 'seller',
    canSell: 1,
    avatarColor: '#1F4638',
    city: '杭州',
    bio: '在西湖边经营一家小小的旧书店，每本书都亲手擦拭、检查过再上架。',
  },
  {
    account: 'seller2@shijuan.cn',
    password: '123456',
    nickname: '纸间书店',
    role: 'seller',
    canSell: 1,
    avatarColor: '#3E5C76',
    city: '南京',
    bio: '书店转型线上，正版旧书清仓。品相如实描述，疑问欢迎随时聊。',
  },
  {
    account: 'seller3@shijuan.cn',
    password: '123456',
    nickname: '阿澈的书架',
    role: 'seller',
    canSell: 1,
    avatarColor: '#4F6B5A',
    city: '北京',
    bio: '计算机专业毕业，出清自己的专业书和闲书。买书送手写书签。',
  },
  {
    account: 'seller4@shijuan.cn',
    password: '123456',
    nickname: '小满书屋',
    role: 'seller',
    canSell: 1,
    avatarColor: '#B8753E',
    city: '成都',
    bio: '两个孩子的妈妈，家里的绘本和艺术书读完一轮，替它们找新主人。',
  },
  {
    account: 'reader1@shijuan.cn',
    password: '123456',
    nickname: '阿柚读书',
    role: 'buyer',
    canSell: 0,
    avatarColor: '#9B4D6B',
    city: '广州',
    bio: '纸质书爱好者，读书很慢但很认真。',
  },
  {
    account: 'reader2@shijuan.cn',
    password: '123456',
    nickname: '南风',
    role: 'buyer',
    canSell: 0,
    avatarColor: '#6A7B53',
    city: '武汉',
    bio: '在通勤地铁上读完大部分书。',
  },
  {
    account: 'reader3@shijuan.cn',
    password: '123456',
    nickname: '晚灯',
    role: 'buyer',
    canSell: 0,
    avatarColor: '#8A5A2B',
    city: '西安',
    bio: '睡前读二十页，是一天里最安静的时刻。',
  },
]

export const seedCategories = [
  { name: '文学小说', slug: 'literature', tagline: '在故事里，借住一晚', tone: '#B65A3A', sortOrder: 1 },
  { name: '人文社科', slug: 'humanities', tagline: '理解世界，也理解彼此', tone: '#3E5C76', sortOrder: 2 },
  { name: '经管励志', slug: 'business', tagline: '把经验，读成自己的', tone: '#9A7A34', sortOrder: 3 },
  { name: '科技计算机', slug: 'tech', tagline: '写给好奇与创造', tone: '#2F5D50', sortOrder: 4 },
  { name: '艺术设计', slug: 'art', tagline: '训练看见美的眼睛', tone: '#9B4D6B', sortOrder: 5 },
  { name: '教材教辅', slug: 'textbooks', tagline: '学长学姐的划重点', tone: '#5B6C8F', sortOrder: 6 },
  { name: '童书绘本', slug: 'children', tagline: '把童年，读给下一代', tone: '#C58A3E', sortOrder: 7 },
  { name: '生活健康', slug: 'life', tagline: '把日子过成喜欢的样子', tone: '#6F7F4E', sortOrder: 8 },
]

const S1 = 'seller@shijuan.cn'
const S2 = 'seller2@shijuan.cn'
const S3 = 'seller3@shijuan.cn'
const S4 = 'seller4@shijuan.cn'

export const seedBooks = [
  {
    title: '百年孤独', author: '加西亚·马尔克斯', publisher: '南海出版公司', publishYear: 2017,
    category: 'literature', condition: '九成新', originalPrice: 55, price: 26.8, shippingFee: 0, stock: 2,
    seller: S1, city: '杭州', theme: 'mustard', style: 'geometry', featured: 1, hoursAgo: 62, views: 328,
    conditionNote: '书脊无折痕，内页干净，仅扉页有原主人留下的签名。',
    description: '范晔译本，精装版。魔幻现实主义的巅峰之作，布恩迪亚家族七代人的孤独宿命。这个版本排版舒服、纸张厚实，适合反复重读。',
  },
  {
    title: '活着', author: '余华', publisher: '作家出版社', publishYear: 2012,
    category: 'literature', condition: '八成新', originalPrice: 28, price: 15.5, shippingFee: 5, stock: 2,
    seller: S1, city: '杭州', theme: 'clay', style: 'frame', featured: 0, hoursAgo: 150, views: 256,
    conditionNote: '封面边角有轻微磨白，内页无笔记、无水渍。',
    description: '余华的代表作，写人对苦难的承受能力，对世界乐观的态度。薄薄一册，却值得放在书架上很多年。',
  },
  {
    title: '平凡的世界（全三册）', author: '路遥', publisher: '北京十月文艺出版社', publishYear: 2017,
    category: 'literature', condition: '九成新', originalPrice: 108, price: 58, shippingFee: 0, stock: 1,
    seller: S1, city: '杭州', theme: 'olive', style: 'monogram', featured: 1, hoursAgo: 20, views: 180,
    conditionNote: '三册齐全，无函套；第二册有约十页铅笔划线，可擦除。',
    description: '茅盾文学奖获奖作品，全三册。写给每一个在平凡生活里认真活着的人。这套是我自己读完的，书脊挺括，适合收藏。',
  },
  {
    title: '围城', author: '钱钟书', publisher: '人民文学出版社', publishYear: 2018,
    category: 'literature', condition: '八成新', originalPrice: 39, price: 20, shippingFee: 6, stock: 1,
    seller: S2, city: '南京', theme: 'cream', style: 'grid', featured: 0, hoursAgo: 122, views: 143,
    conditionNote: '自然旧，书口有少量黄斑，不影响阅读。',
    description: '“城外的人想冲进去，城里的人想逃出来。”钱钟书唯一的长篇小说，语言机锋处处，常读常新。',
  },
  {
    title: '月亮与六便士', author: '毛姆', publisher: '浙江文艺出版社', publishYear: 2019,
    category: 'literature', condition: '九成新', originalPrice: 45, price: 24, shippingFee: 5, stock: 2,
    seller: S1, city: '杭州', theme: 'navy', style: 'arch', featured: 1, hoursAgo: 41, views: 212,
    conditionNote: '几乎全新，仅读过一遍，无划线无折角。',
    description: '满地都是六便士，他却抬头看见了月亮。毛姆以高更为原型写就的小说，关于理想、选择与代价。',
  },
  {
    title: '白夜行', author: '东野圭吾', publisher: '南海出版公司', publishYear: 2013,
    category: 'literature', condition: '八成新', originalPrice: 59.6, price: 30, shippingFee: 0, stock: 1,
    seller: S2, city: '南京', theme: 'ink', style: 'waves', featured: 0, hoursAgo: 170, views: 301,
    conditionNote: '封面略有折痕，内页完整干净。',
    description: '东野圭吾的封神之作。我的天空里没有太阳，总是黑夜，但并不暗，因为有东西代替了太阳。',
  },
  {
    title: '小王子', author: '圣埃克苏佩里', publisher: '人民文学出版社', publishYear: 2018,
    category: 'literature', condition: '九成新', originalPrice: 32, price: 16, shippingFee: 5, stock: 1,
    seller: S1, city: '杭州', theme: 'sky', style: 'arch', featured: 0, hoursAgo: 92, views: 98,
    conditionNote: '彩插版，内页干净如新。',
    description: '真正重要的东西，用眼睛是看不见的。适合大人重读的童话，这本是彩插版，纸张和色彩都很好。',
  },
  {
    title: '我与地坛', author: '史铁生', publisher: '人民文学出版社', publishYear: 2011,
    category: 'literature', condition: '全新', originalPrice: 36, price: 19.8, shippingFee: 5, stock: 1,
    seller: S2, city: '南京', theme: 'sage', style: 'frame', featured: 1, hoursAgo: 18, views: 167,
    conditionNote: '朋友送了一本重份，全新未拆封。',
    description: '史铁生用十五年时间写成的地方与生命之书。“死是一件不必急于求成的事，死是一个必然会降临的节日。”',
  },
  {
    title: '撒哈拉的故事', author: '三毛', publisher: '北京十月文艺出版社', publishYear: 2017,
    category: 'literature', condition: '八成新', originalPrice: 39, price: 20, shippingFee: 5, stock: 1,
    seller: S1, city: '杭州', theme: 'sand', style: 'monogram', featured: 0, hoursAgo: 196, views: 132,
    conditionNote: '封面有轻微卷边，内页无字迹。',
    description: '三毛在撒哈拉沙漠的生活手记。白手起家布置房子、和荷西在沙漠里结婚，读来轻快又自由。',
  },
  {
    title: '长安的荔枝', author: '马伯庸', publisher: '湖南文艺出版社', publishYear: 2022,
    category: 'literature', condition: '九成新', originalPrice: 45, price: 26, shippingFee: 0, stock: 1,
    seller: S2, city: '南京', theme: 'rose', style: 'geometry', featured: 0, hoursAgo: 16, views: 189,
    conditionNote: '一版一印，读完一遍，品相很好。',
    description: '一骑红尘妃子笑，无人知是荔枝来。小吏李善德接下不可能完成的任务，把职场与人性写得又好笑又心酸。',
  },
  {
    title: '人类简史', author: '尤瓦尔·赫拉利', publisher: '中信出版社', publishYear: 2014,
    category: 'humanities', condition: '九成新', originalPrice: 68, price: 33, shippingFee: 0, stock: 1,
    seller: S2, city: '南京', theme: 'clay', style: 'waves', featured: 1, hoursAgo: 66, views: 276,
    conditionNote: '书脊挺括，内页有少量铅笔划线。',
    description: '从认知革命、农业革命到科学革命，重新讲述智人如何成为地球的主宰。视角宏大，读起来却毫不枯燥。',
  },
  {
    title: '置身事内：中国政府与经济发展', author: '兰小欢', publisher: '上海人民出版社', publishYear: 2021,
    category: 'humanities', condition: '九成新', originalPrice: 65, price: 38, shippingFee: 0, stock: 2,
    seller: S2, city: '南京', theme: 'forest', style: 'grid', featured: 1, hoursAgo: 88, views: 390,
    conditionNote: '无笔记无划线，保存得很好。',
    description: '用通俗的语言讲清地方政府在经济发展中的角色：土地财政、招商引资、产业升级。理解当代中国经济的入门好书。',
  },
  {
    title: '乡土中国', author: '费孝通', publisher: '人民出版社', publishYear: 2015,
    category: 'humanities', condition: '八成新', originalPrice: 26, price: 14, shippingFee: 6, stock: 1,
    seller: S2, city: '南京', theme: 'cream', style: 'frame', featured: 0, hoursAgo: 270, views: 87,
    conditionNote: '有前主人的少量批注，字迹工整。',
    description: '中国社会学的经典之作。“差序格局”“礼治秩序”等概念，至今仍是理解中国社会的钥匙。',
  },
  {
    title: '明朝那些事儿（增补版 全九册）', author: '当年明月', publisher: '北京联合出版公司', publishYear: 2017,
    category: 'humanities', condition: '九成新', originalPrice: 358, price: 168, shippingFee: 0, stock: 1,
    seller: S2, city: '南京', theme: 'plum', style: 'monogram', featured: 1, hoursAgo: 44, views: 354,
    conditionNote: '九册全，无缺页；第一册有翻阅痕迹，其余八册接近全新。',
    description: '从洪武开国写到崇祯自缢，三百年明朝历史写得跌宕又幽默。全套九册一次出，适合作为历史入门。',
  },
  {
    title: '枪炮、病菌与钢铁', author: '贾雷德·戴蒙德', publisher: '中信出版社', publishYear: 2016,
    category: 'humanities', condition: '八成新', originalPrice: 78, price: 39, shippingFee: 6, stock: 1,
    seller: S2, city: '南京', theme: 'ink', style: 'geometry', featured: 0, hoursAgo: 204, views: 110,
    conditionNote: '封面边角轻微磕碰，内页干净。',
    description: '为什么是欧亚大陆的人征服了美洲，而不是相反？戴蒙德从地理、作物、病菌与文字出发，给出了一种宏大的解释。',
  },
  {
    title: '原则', author: '瑞·达利欧', publisher: '中信出版社', publishYear: 2018,
    category: 'business', condition: '九成新', originalPrice: 98, price: 45, shippingFee: 0, stock: 1,
    seller: S2, city: '南京', theme: 'navy', style: 'grid', featured: 0, hoursAgo: 130, views: 152,
    conditionNote: '精装，书衣完整，无笔记。',
    description: '桥水基金创始人瑞·达利欧总结的生活与工作原则。极度透明、极度求真，以及如何把痛苦变成进步。',
  },
  {
    title: '纳瓦尔宝典', author: '埃里克·乔根森', publisher: '中信出版社', publishYear: 2022,
    category: 'business', condition: '全新', originalPrice: 59, price: 30, shippingFee: 5, stock: 1,
    seller: S2, city: '南京', theme: 'mustard', style: 'frame', featured: 0, hoursAgo: 14, views: 121,
    conditionNote: '全新塑封未拆，多买了一本。',
    description: '硅谷投资人纳瓦尔关于财富与幸福的思考合集。不教你投机，而是教你如何用判断力和杠杆创造长期价值。',
  },
  {
    title: '穷查理宝典', author: '彼得·考夫曼', publisher: '中信出版社', publishYear: 2016,
    category: 'business', condition: '九成新', originalPrice: 128, price: 72, shippingFee: 0, stock: 1,
    seller: S2, city: '南京', theme: 'olive', style: 'arch', featured: 0, hoursAgo: 224, views: 143,
    conditionNote: '精装大开本，书角完好，内页干净。',
    description: '查理·芒格的演讲与思想集。多元思维模型、逆向思考、人类误判心理学，一本可以随时翻开的智慧之书。',
  },
  {
    title: '深入理解计算机系统（原书第3版）', author: '兰德尔·E.布莱恩特', publisher: '机械工业出版社', publishYear: 2016,
    category: 'tech', condition: '九成新', originalPrice: 139, price: 78, shippingFee: 0, stock: 2,
    seller: S3, city: '北京', theme: 'ink', style: 'frame', featured: 1, hoursAgo: 38, views: 412,
    conditionNote: '仅翻阅前四章，无划线无笔记，附带原书光盘。',
    description: 'CSAPP，计算机专业必读经典。从比特、汇编到链接、并发，把程序在机器上如何运行讲得透彻。这本很新，光盘也在。',
  },
  {
    title: '算法导论（原书第3版）', author: '托马斯·H.科尔曼', publisher: '机械工业出版社', publishYear: 2013,
    category: 'tech', condition: '八成新', originalPrice: 128, price: 66, shippingFee: 0, stock: 1,
    seller: S3, city: '北京', theme: 'forest', style: 'geometry', featured: 1, hoursAgo: 56, views: 298,
    conditionNote: '封面有使用痕迹，内页有较多铅笔演算，可擦。',
    description: '算法领域的百科全书，CLRS。内容全面、证明严谨，适合系统学习数据结构与算法，也适合放在手边随时查。',
  },
  {
    title: '代码整洁之道', author: '罗伯特·C.马丁', publisher: '人民邮电出版社', publishYear: 2010,
    category: 'tech', condition: '九成新', originalPrice: 59, price: 29, shippingFee: 6, stock: 1,
    seller: S3, city: '北京', theme: 'sky', style: 'grid', featured: 0, hoursAgo: 110, views: 187,
    conditionNote: '内页干净，仅前两章有少量荧光笔标记。',
    description: 'Bob 大叔的经典之作。命名、函数、注释、错误处理、单元测试……一个个具体规则帮你写出让同事感谢的代码。',
  },
  {
    title: '数学之美（第三版）', author: '吴军', publisher: '人民邮电出版社', publishYear: 2020,
    category: 'tech', condition: '九成新', originalPrice: 69, price: 36, shippingFee: 6, stock: 1,
    seller: S3, city: '北京', theme: 'sand', style: 'monogram', featured: 0, hoursAgo: 158, views: 165,
    conditionNote: '无笔记，书脊无折痕。',
    description: '吴军博士把信息论、搜索、自然语言处理背后的数学讲得清楚又有趣。文科生也能读懂的科技通识。',
  },
  {
    title: '设计中的设计', author: '原研哉', publisher: '山东人民出版社', publishYear: 2006,
    category: 'art', condition: '九成新', originalPrice: 48, price: 28, shippingFee: 6, stock: 2,
    seller: S4, city: '成都', theme: 'cream', style: 'arch', featured: 1, hoursAgo: 86, views: 231,
    conditionNote: '自然旧，内页干净，无缺页。',
    description: '原研哉关于“设计到底是什么”的思考。重新发现日常之物，无印良品的设计哲学尽在其中。',
  },
  {
    title: '写给大家看的设计书（第4版）', author: '罗宾·威廉姆斯', publisher: '人民邮电出版社', publishYear: 2017,
    category: 'art', condition: '八成新', originalPrice: 59, price: 27, shippingFee: 6, stock: 1,
    seller: S4, city: '成都', theme: 'rose', style: 'geometry', featured: 0, hoursAgo: 134, views: 124,
    conditionNote: '封面有折痕，内页有少量铅笔标注。',
    description: '亲密性、对齐、重复、对比——四个基本原则，让没有设计基础的人也能做出干净好看的版面。',
  },
  {
    title: '艺术的故事', author: '贡布里希', publisher: '广西美术出版社', publishYear: 2014,
    category: 'art', condition: '九成新', originalPrice: 280, price: 138, shippingFee: 0, stock: 1,
    seller: S4, city: '成都', theme: 'clay', style: 'frame', featured: 1, hoursAgo: 40, views: 209,
    conditionNote: '大开本精装，书衣完好，内页铜版纸无划痕。',
    description: '西方艺术史入门经典，从洞穴壁画讲到现代实验艺术。贡布里希的语言亲切流畅，配图质量极高，值得放在家里慢慢翻。',
  },
  {
    title: '高等数学（第七版 上册）', author: '同济大学数学系', publisher: '高等教育出版社', publishYear: 2014,
    category: 'textbooks', condition: '七成新', originalPrice: 39.8, price: 12, shippingFee: 5, stock: 1,
    seller: S3, city: '北京', theme: 'sage', style: 'grid', featured: 0, hoursAgo: 250, views: 146,
    conditionNote: '有较多课堂笔记和公式标注，适合预习复习。',
    description: '同济高数第七版上册，理工科通用教材。前主人的笔记很工整，重点公式都标了出来，适合预算有限的学弟学妹。',
  },
  {
    title: '西方哲学史（修订版）', author: '张志伟', publisher: '中国人民大学出版社', publishYear: 2016,
    category: 'textbooks', condition: '九成新', originalPrice: 58, price: 32, shippingFee: 6, stock: 1,
    seller: S3, city: '北京', theme: 'plum', style: 'arch', featured: 0, hoursAgo: 180, views: 92,
    conditionNote: '考研用书，重点章节有少量划线。',
    description: '中国人民大学哲学院教材，从古希腊到黑格尔，脉络清晰。适合哲学专业学生和想系统入门的读者。',
  },
  {
    title: '猜猜我有多爱你', author: '山姆·麦克布雷尼', publisher: '明天出版社', publishYear: 2013,
    category: 'children', condition: '八成新', originalPrice: 38.8, price: 15, shippingFee: 5, stock: 2,
    seller: S4, city: '成都', theme: 'rose', style: 'waves', featured: 0, hoursAgo: 116, views: 203,
    conditionNote: '亲子共读过的书，封面有轻微折痕，内页完好。',
    description: '“我爱你，一直到月亮那里，再绕回来。”大兔子和小兔子的睡前对话，温暖了无数个夜晚。硬壳精装，耐翻。',
  },
  {
    title: '神奇校车·桥梁书版（全20册）', author: '乔安娜·柯尔', publisher: '贵州人民出版社', publishYear: 2014,
    category: 'children', condition: '九成新', originalPrice: 168, price: 75, shippingFee: 0, stock: 1,
    seller: S4, city: '成都', theme: 'mustard', style: 'monogram', featured: 0, hoursAgo: 72, views: 178,
    conditionNote: '20册齐全，无涂画，部分册有轻微翻阅痕。',
    description: '卷毛老师带着孩子们钻进人体、飞进太空、潜入海底。桥梁书版文字量适中，适合 5-9 岁孩子从图画书过渡到自主阅读。',
  },
  {
    title: '断舍离', author: '山下英子', publisher: '广西科学技术出版社', publishYear: 2013,
    category: 'life', condition: '九成新', originalPrice: 36, price: 14, shippingFee: 5, stock: 1,
    seller: S4, city: '成都', theme: 'sage', style: 'frame', featured: 0, hoursAgo: 212, views: 101,
    conditionNote: '读过一遍，内页干净。',
    description: '断 = 断绝不需要的东西，舍 = 舍弃多余的废物，离 = 脱离对物品的执着。一本关于整理房间，也整理内心的小书。',
  },
  {
    title: '四季便当', author: '吉井忍', publisher: '广西师范大学出版社', publishYear: 2014,
    category: 'life', condition: '九成新', originalPrice: 69, price: 35, shippingFee: 6, stock: 1,
    seller: S4, city: '成都', theme: 'olive', style: 'waves', featured: 0, hoursAgo: 46, views: 86,
    conditionNote: '彩图版，内页干净，无油渍。',
    description: '日本作家吉井忍的便当手记，按春夏秋冬四季编排。每道菜都有故事和做法，读着读着就想系上围裙。',
  },
]

// 历史订单：用于展示真实评价与卖家信誉。hoursAgo 表示下单距现在的小时数。
// 每笔订单都从对应书籍库存中扣减 1 本。
export const seedOrders = [
  {
    buyer: 'buyer@shijuan.cn', bookTitle: '活着', status: 'completed', hoursAgo: 190, shipAfterHours: 20,
    completeAfterHours: 96, shipCompany: '中通快递', shipNo: 'ZT202612180731',
    address: { name: '小拾', phone: '13800138000', region: '上海市 徐汇区', detail: '漕溪北路 88 号 3 号楼 502 室' },
    review: {
      rating: 5,
      content: '书比想象中还要好，书页干净，包装用了两层气泡袋，收到时一点折角都没有。余华的文字后劲太大了，读完久久缓不过来。',
      tags: ['品相相符', '包装用心', '发货迅速'],
      hoursAgo: 52,
    },
  },
  {
    buyer: 'reader1@shijuan.cn', bookTitle: '百年孤独', status: 'completed', hoursAgo: 150, shipAfterHours: 14,
    completeAfterHours: 72, shipCompany: '顺丰速运', shipNo: 'SF1489026317502',
    address: { name: '阿柚', phone: '13612345678', region: '广东省 广州市 天河区', detail: '体育西路 101 号 1203 房' },
    review: {
      rating: 5,
      content: '精装版很有分量，九成新描述得很准确，只有扉页有原主人的签名，完全不影响阅读。包装很用心，书角一点没磕。',
      tags: ['品相相符', '包装用心', '沟通愉快'],
      hoursAgo: 70,
    },
  },
  {
    buyer: 'reader2@shijuan.cn', bookTitle: '置身事内：中国政府与经济发展', status: 'completed', hoursAgo: 130, shipAfterHours: 10,
    completeAfterHours: 60, shipCompany: '韵达快递', shipNo: 'YD3901827461023',
    address: { name: '南风', phone: '13787654321', region: '湖北省 武汉市 洪山区', detail: '珞喻路 1037 号东湖花园 6 栋 201' },
    review: {
      rating: 5,
      content: '正版无疑，纸张和印刷都很好。兰小欢讲得通透，值得每一个关心中国经济的人读。卖家还送了一张书店的书签。',
      tags: ['品相相符', '包装用心', '沟通愉快'],
      hoursAgo: 64,
    },
  },
  {
    buyer: 'reader3@shijuan.cn', bookTitle: '深入理解计算机系统（原书第3版）', status: 'completed', hoursAgo: 116, shipAfterHours: 8,
    completeAfterHours: 54, shipCompany: '顺丰速运', shipNo: 'SF1489026391087',
    address: { name: '晚灯', phone: '13566558899', region: '陕西省 西安市 雁塔区', detail: '长安南路 199 号 5 单元 602' },
    review: {
      rating: 5,
      content: '书很厚但保存得相当好，光盘也在。卖家发货很快，还附了一张手写便签，体验非常好。',
      tags: ['发货迅速', '包装用心', '品相相符'],
      hoursAgo: 56,
    },
  },
  {
    buyer: 'reader1@shijuan.cn', bookTitle: '猜猜我有多爱你', status: 'completed', hoursAgo: 100, shipAfterHours: 18,
    completeAfterHours: 66, shipCompany: '中通快递', shipNo: 'ZT202612101527',
    address: { name: '阿柚', phone: '13612345678', region: '广东省 广州市 天河区', detail: '体育西路 101 号 1203 房' },
    review: {
      rating: 4,
      content: '绘本很温馨，封面有一点翻阅痕迹但不影响阅读，内页很干净，孩子很喜欢。',
      tags: ['品相相符', '沟通愉快'],
      hoursAgo: 32,
    },
  },
  {
    buyer: 'reader2@shijuan.cn', bookTitle: '设计中的设计', status: 'completed', hoursAgo: 94, shipAfterHours: 12,
    completeAfterHours: 70, shipCompany: '圆通速递', shipNo: 'YT7701938264510',
    address: { name: '南风', phone: '13787654321', region: '湖北省 武汉市 洪山区', detail: '珞喻路 1037 号东湖花园 6 栋 201' },
    review: {
      rating: 5,
      content: '找了很久的版本，品相超出预期，感谢卖家细心包装，还放了一张防潮纸。',
      tags: ['包装用心', '品相相符'],
      hoursAgo: 20,
    },
  },
]

// 买家演示账号的当前订单：已付款待发货 + 已完成待评价之外的另一笔待完成订单
export const seedBuyerOrders = [
  {
    buyer: 'buyer@shijuan.cn', bookTitle: '月亮与六便士', status: 'pending_shipment', hoursAgo: 26,
    address: { name: '小拾', phone: '13800138000', region: '上海市 徐汇区', detail: '漕溪北路 88 号 3 号楼 502 室' },
    note: '工作日白天家里没人，麻烦放快递柜，谢谢。',
    paymentMethod: 'wechat',
  },
]

export const seedAddresses = [
  {
    user: 'buyer@shijuan.cn', name: '小拾', phone: '13800138000', region: '上海市 徐汇区',
    detail: '漕溪北路 88 号 3 号楼 502 室', isDefault: 1,
  },
  {
    user: 'reader1@shijuan.cn', name: '阿柚', phone: '13612345678', region: '广东省 广州市 天河区',
    detail: '体育西路 101 号 1203 房', isDefault: 1,
  },
  {
    user: 'reader2@shijuan.cn', name: '南风', phone: '13787654321', region: '湖北省 武汉市 洪山区',
    detail: '珞喻路 1037 号东湖花园 6 栋 201', isDefault: 1,
  },
  {
    user: 'reader3@shijuan.cn', name: '晚灯', phone: '13566558899', region: '陕西省 西安市 雁塔区',
    detail: '长安南路 199 号 5 单元 602', isDefault: 1,
  },
]

export const seedFavorites = [
  { user: 'buyer@shijuan.cn', bookTitle: '百年孤独' },
  { user: 'buyer@shijuan.cn', bookTitle: '置身事内：中国政府与经济发展' },
  { user: 'buyer@shijuan.cn', bookTitle: '设计中的设计' },
]

export const seedCart = [
  { user: 'buyer@shijuan.cn', bookTitle: '小王子', quantity: 1 },
  { user: 'buyer@shijuan.cn', bookTitle: '断舍离', quantity: 1 },
]

// 聊天种子：hoursAgo 为消息距现在的小时数（越小越新）；read 表示对方是否已读。
export const seedThreads = [
  {
    buyer: 'buyer@shijuan.cn', seller: 'seller@shijuan.cn', bookTitle: '月亮与六便士',
    messages: [
      { from: 'buyer', text: '你好，请问这本《月亮与六便士》有划线或者缺页吗？', hoursAgo: 28, read: true },
      { from: 'seller', text: '你好，仔细检查过了，内页很干净，没有划线也没有折角，几乎就是新的～', hoursAgo: 27.6, read: true },
      { from: 'buyer', text: '太好了，那我拍下啦，麻烦帮我包严实一点。', hoursAgo: 26.2, read: true },
      { from: 'seller', text: '收到！已经看到你的订单了，今天下午就给你打包，明天一早寄出。', hoursAgo: 23, read: false },
    ],
  },
  {
    buyer: 'buyer@shijuan.cn', seller: 'seller3@shijuan.cn', bookTitle: '算法导论（原书第3版）',
    messages: [
      { from: 'buyer', text: '你好，请问书里的铅笔演算痕迹多吗？会不会影响阅读？', hoursAgo: 54, read: true },
      { from: 'seller', text: '主要集中在动态规划和图论那几章，其他章节比较干净。都是铅笔写的，拿橡皮轻轻擦就能掉。', hoursAgo: 53.3, read: true },
      { from: 'buyer', text: '了解，谢谢！我再考虑一下～', hoursAgo: 53, read: true },
      { from: 'seller', text: '不客气，需要的话随时叫我，可以给你留到周末。', hoursAgo: 52.6, read: true },
    ],
  },
  {
    buyer: 'buyer@shijuan.cn', seller: 'seller2@shijuan.cn', bookTitle: '置身事内：中国政府与经济发展',
    messages: [
      { from: 'buyer', text: '请问这本书是哪一年印刷的？是正版吗？', hoursAgo: 100, read: true },
      { from: 'seller', text: '2021 年一版，2022 年重印，书店正规渠道进的货，放心哈。', hoursAgo: 99.2, read: true },
      { from: 'seller', text: '扉页有书店印章，介意的话慎拍～', hoursAgo: 99.1, read: true },
    ],
  },
  {
    buyer: 'reader1@shijuan.cn', seller: 'seller@shijuan.cn', bookTitle: '撒哈拉的故事',
    messages: [
      { from: 'buyer', text: '你好，请问《撒哈拉的故事》还在吗？封面卷边明显吗？', hoursAgo: 3.2, read: false },
    ],
  },
  {
    buyer: 'reader2@shijuan.cn', seller: 'seller2@shijuan.cn', bookTitle: '原则',
    messages: [
      { from: 'buyer', text: '你好，请问《原则》是精装还是平装？书衣还在吗？', hoursAgo: 5.5, read: false },
    ],
  },
]
