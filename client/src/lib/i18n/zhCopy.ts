// Literal Chinese copy for public storefront components that predate the
// keyed SITE_STRINGS dictionary.
//
// The keyed dictionary remains the source of truth for translated page and
// navigation copy. Some of the highest-traffic marketing components were
// written with literal English JSX, so switching to 中文 left entire sections
// in English. `useZhCopy()` in hooks/useZhCopy.ts resolves those literals
// against this table. Keys are the exact English strings rendered by the UI.
//
// Keep entries grouped by area. Brand names (Old Guys Cabinetry, StoneCreek) and
// product model numbers are intentionally left as-is.

export const ZH_COPY: Record<string, string> = {
  // ---- Shared navigation / actions -------------------------------------
  "Hardware": "五金配件",
  "Open menu": "打开菜单",
  "Close menu": "关闭菜单",
  "Show site menu": "显示网站菜单",
  "Shopping cart": "购物车",
  "Shopping navigation": "购物导航",
  "Toggle menu": "切换菜单",
  "Open Designer cart": "打开设计器购物车",
  "Hide site menu for full-screen design": "全屏设计时隐藏网站菜单",
  "Full screen": "全屏显示",
  "Sales Forecast": "销售预测",
  "Affiliate Portal": "联盟门户",
  "Manage this affiliate storefront": "管理此联盟店面",
  "Manage your personal sign-in and profile": "管理您的登录信息与个人资料",
  "Cart": "购物车",
  "Sign In": "登录",
  "Sign Out": "退出登录",
  "Account": "账户",
  "Account menu": "账户菜单",
  "My Account": "我的账户",
  "Admin": "管理后台",
  "Affiliate": "联盟中心",
  "Loading…": "加载中…",
  "More": "更多",
  "Close": "关闭",
  "Back": "返回",
  "Continue": "继续",

  // ---- Home hero --------------------------------------------------------
  "Plan Your Complete": "规划您的完整",
  "Kitchen & Bath.": "厨房与卫浴。",
  "Start with a complete kitchen idea, select a style and package, then customize the layout, surfaces, fixtures, and quote for your space.":
    "从一个完整的厨房构想开始，选择风格与套餐，再按您的空间定制布局、台面、配件并获取报价。",
  "Shop by Style": "按风格选购",
  "Plan a Complete Kitchen": "规划整套厨房",
  "Kitchen Packages": "厨房套餐",
  "Start from Scratch": "从零开始设计",
  "Plan a Closet": "规划衣帽间",
  "Beautiful white shaker kitchen": "优雅的白色摇门厨房",
  "StoneCreek bathroom fixtures": "StoneCreek 卫浴配件",
  "Cherry kitchen": "樱桃木厨房",
  "Cabinets": "橱柜",
  "Full catalog, every door style": "完整目录，涵盖每种门板款式",
  "Surfaces": "台面",
  "Quartz, tile, flooring & more": "石英石、瓷砖、地板等",
  "Fixtures": "卫浴配件",
  "Sinks, faucets, showers, toilets": "水槽、龙头、淋浴、马桶",
  "Design": "设计工具",
  "3D kitchen designer included": "内含 3D 厨房设计器",

  // ---- Home: four questions --------------------------------------------
  "About Your Kitchen": "关于您的厨房",
  "The four questions to answer first": "首先回答这四个问题",
  "A simple starting point for planning a kitchen that works for your space and your life.":
    "一个简单的起点，帮您规划既适合空间、又贴合生活的厨房。",
  "Where do I start?": "从哪里开始？",
  "Start with how you use your kitchen: prep, cook, clean up, and store. Then lay those work areas onto your walls before choosing finishes.":
    "先想想您如何使用厨房：备餐、烹饪、清洁和收纳。确定这些工作区在墙面上的位置，再挑选饰面。",
  "What layout fits my space?": "哪种布局适合我的空间？",
  "Try a single-wall, galley, L-shape, U-shape, or island layout in the designer and compare the options side by side.":
    "在设计器中尝试一字型、走廊型、L 型、U 型或岛台布局，并排比较不同方案。",
  "What should I measure?": "我需要测量什么？",
  "Measure each wall, the ceiling height, and every window, door, and opening from the corner. Rough measurements are enough to begin.":
    "测量每面墙、层高，以及从墙角到每扇窗、门和开口的距离。粗略尺寸即可开始规划。",
  "When will I know the price?": "什么时候能看到价格？",
  "Your quote and materials list update as you build, including cabinets, fillers, and trim, so you can see the cost from the first cabinet onward.":
    "报价和材料清单会随设计实时更新，包含橱柜、填充板和装饰条，从第一件橱柜起就能看到费用。",
  "Start Designing": "开始设计",
  "Read the Kitchen Planning Guide": "阅读厨房规划指南",
  "Browse Kitchen Packages": "浏览厨房套餐",
  "Kitchen package preview": "厨房套餐预览",

  // ---- Home: featured cabinet color line --------------------------------
  "Featured Door Styles": "精选门板款式",
  "Choose Your Cabinet Color": "选择橱柜颜色",
  "Start with a real door sample. Move from bright white through natural tones and colors to deep black, six cabinet lines at a time.":
    "从真实门板样品开始。从亮白、自然木色与彩色，到深邃黑色，每页展示六个橱柜系列。",
  "Light": "浅色",
  "Deep": "深色",
  "Door color spectrum from light to dark": "从浅到深的门板颜色光谱",
  "Showing": "显示",
  "of": "，共",
  "cabinet color lines": "个橱柜颜色系列",
  "Door color line pages": "门板颜色系列分页",
  "Show previous six cabinet color lines": "显示前六个橱柜颜色系列",
  "Show next six cabinet color lines": "显示后六个橱柜颜色系列",
  "View Cabinets": "查看橱柜",
  "View": "查看",
  "cabinets": "橱柜",
  "Featured cabinet displays": "精选橱柜实景",
  "Featured cabinet display": "精选橱柜展示",
  "See the featured cabinets in a finished kitchen": "在成品厨房中欣赏精选橱柜",
  "Browse the room displays after choosing a color, then open the matching cabinet line to build your own layout.":
    "选定颜色后浏览空间实景，再打开对应的橱柜系列，打造属于您的布局。",
  "Active cabinet lines": "在售橱柜系列",
  "Active cabinet line": "在售橱柜系列",
  "Featured cabinet line": "精选橱柜系列",
  "Photos": "实景照片",
  "room scenes": "空间实景",
  "finished kitchen cabinet display": "成品厨房橱柜展示",
  "door sample": "门板样品",
  "View These Cabinets": "查看这些橱柜",
  "Browse All Door Styles": "浏览全部门板款式",
  "Start Designing Your Kitchen": "开始设计您的厨房",
  "Loading cabinet colors and featured displays": "正在加载橱柜颜色与精选展示",
  "Preparing the door samples and finished cabinet displays.": "正在准备门板样品与成品橱柜展示。",
  "Cabinet line": "橱柜系列",
  "Door sample": "门板样品",

  // ---- Home: product showcase ------------------------------------------
  "Everything You Need": "您所需的一切",
  "One Platform, Every Product": "一个平台，涵盖所有产品",
  "From countertops to complete bathroom kits — shop everything for your next kitchen or bath project at trade pricing.":
    "从台面到整套卫浴，以贸易价格选购您的下一个厨房或卫浴项目所需的一切。",
  "Countertops & Tile": "台面与瓷砖",
  "Premium quartz slabs, porcelain tile, mosaic backsplash, and luxury flooring options.":
    "优质石英石板、瓷砖、马赛克防溅墙与高端地板选项。",
  "Browse Surfaces": "浏览台面与配件",
  "StoneCreek Fixtures": "StoneCreek 卫浴配件",
  "Exclusive sinks, faucets, and kitchen accessories. Modern designs at wholesale pricing.":
    "独家水槽、龙头与厨房配件，现代设计，批发价格。",
  "StoneCreek Collection": "StoneCreek 系列",
  "Plumber's Choice": "水暖工之选",
  "Complete bathroom install kits — showers, toilets, and bidets. Everything a plumber needs.":
    "整套卫浴安装方案——淋浴、马桶与坐便器，水暖工所需一应俱全。",
  "Shop Plumber's Choice": "选购水暖工之选",
  "Shop by Door Style": "按门板款式选购",

  // ---- Home: affiliate program -----------------------------------------
  "Your Own Branded Storefront": "您的专属品牌店面",
  "Get a custom-branded storefront powered by the full Old Guys Cabinetry catalog. Your name, your brand, our backend.":
    "基于完整 Old Guys Cabinetry 产品目录打造专属品牌店面。您的名称、您的品牌、我们的后台。",
  "Earn on Every Order": "每笔订单都能获利",
  "Thousands of Products": "数千种产品",
  "Cabinets, countertops, tile, flooring, sinks, faucets, showers, toilets — your customers get access to everything.":
    "橱柜、台面、瓷砖、地板、水槽、龙头、淋浴与马桶——您的客户都能选购。",
  "Trade Pricing Built In": "内置贸易价格",
  "Your customers see competitive trade pricing automatically. You don't negotiate — the platform handles it.":
    "您的客户会自动看到具竞争力的贸易价格。无需议价——平台自动处理。",
  "3D Designer Included": "内含 3D 设计器",
  "Your customers can build their kitchen in 3D right on your storefront. No extra software.":
    "客户可直接在您的店面用 3D 设计厨房，无需额外软件。",
  "We Handle Fulfillment": "我们负责履约",
  "Orders ship direct from the supply network. You focus on sales and relationships — we handle the logistics.":
    "订单由供应网络直接发货。您专注于销售与客户关系——物流交给我们。",
  "Start Your Affiliate Storefront": "开设您的联盟店面",

  // ---- Home: platform feature visual -----------------------------------
  "PRICE BY DOOR STYLE": "按门板款式定价",
  "Shaker White": "白色摇门",
  "Frost White": "霜白",
  "Graphite": "石墨灰",
  "Shaker": "摇门",
  "Raised Panel": "凸面板",
  "Contemporary Slab": "现代平板",
  'B24 — 24" Double Door Base Cabinet': "B24 — 24 英寸双门底柜",

  // ---- Home footer ------------------------------------------------------
  "FAQ": "常见问题",
  "Surfaces & Fixtures": "台面与配件",
  "Career Opportunities": "职业机会",
  "Featured cabinet lines": "精选橱柜系列",
  "Pick a door style, see its cabinet lineup:": "选择门板款式，查看对应的橱柜系列：",

  // ---- Shared footer ----------------------------------------------------
  "Cabinet Education": "橱柜知识",
  "Kitchen Planning Guide": "厨房规划指南",
  "Kitchen Design FAQ": "厨房设计常见问题",
  "Fixture Photo Match": "配件照片匹配",
  "Subscription Plans": "订阅方案",
  "About Old Guys Cabinetry": "关于 Old Guys Cabinetry",
  "Contact Us": "联系我们",
  "Career opportunities": "职业机会",
  "Legal": "法律条款",
  "Shipping Policy": "配送政策",
  "Return Policy": "退货政策",
  "Privacy Policy": "隐私政策",
  "Terms & Conditions": "条款与条件",
  "Warranty": "质保",
  "Affiliate Agreement": "联盟协议",
  "Sales Rep Agreement": "销售代表协议",
  "470 N Tamiami Trail": "北塔米亚米小径 470 号",
  "Osprey, FL 34229": "佛罗里达州奥斯特里 34229",
  "Review us on Google": "在 Google 上评价我们",
  "Read our Google reviews": "查看我们的 Google 评价",
  "Google reviews": "Google 评价",
  "Sign-in didn't complete. Please try again.": "登录未完成，请重试。",

  // ---- Misc common CTAs ------------------------------------------------
  "Learn More": "了解更多",
  "View All": "查看全部",
  "Shop Now": "立即选购",
  "Browse Catalog": "浏览目录",
  "Get a Quote": "获取报价",
  "Add to Cart": "加入购物车",
  "Continue Shopping": "继续购物",
  "Checkout": "结算",
  "Remove": "移除",
  "Subtotal": "小计",
  "Qty": "数量",
  "Price": "价格",
  "Finish": "饰面",
  "Door Style": "门板款式",
  "Specifications": "规格",
  "Filter": "筛选",
  "Sort": "排序",
  "Search cabinets…": "搜索橱柜…",

  // ---- Catalog ---------------------------------------------------------
  "Modern kitchen with full cabinetry — base, wall and tall cabinets": "配备完整橱柜的现代厨房——底柜、吊柜与高柜",
  "kitchen room scene": "厨房空间实景",
  "Free shipping": "免运费",
  "Quick view": "快速查看",
  "Feature styles appear here after their Cabinet Config information and verified room scene are provided.":
    "提供橱柜配置信息与已核实的空间实景后，精选款式将显示在此处。",
  "Cabinet filters and sorting": "橱柜筛选与排序",
  "Filters & sorting": "筛选与排序",
  "Clear": "清除",
  "Color": "颜色",
  "All stocked colors": "所有现货颜色",
  "Construction": "结构",
  "Uses the selected line’s documented box, drawer, and hardware construction.":
    "采用所选系列已记录的箱体、抽屉与五金结构。",
  "ADA-compliant options": "符合 ADA 的选项",
  "Show accessible-height cabinets and ADA-coded models only.": "仅显示无障碍高度橱柜和 ADA 型号。",
  "Sort cabinets": "橱柜排序",
  "Choose a door style to see stocked cabinet results.": "选择门板款式以查看有货的橱柜结果。",
  "{count} cabinets match these selections.": "有 {count} 款橱柜符合当前选择。",
  "Filter & sort cabinets": "筛选与排序橱柜",
  "Filter cabinets": "筛选橱柜",
  "Change line": "更换系列",
  "Search cabinets": "搜索橱柜",
  "Any construction": "任何结构",
  "Builder Grade": "工程级",
  "Plywood components": "胶合板组件",
  "Furniture-board box": "家具板箱体",
  "Soft-close hardware": "缓冲静音五金",
  "SKU: A–Z": "SKU：A–Z",
  "Width: narrow to wide": "宽度：从窄到宽",
  "Width: wide to narrow": "宽度：从宽到窄",
  "Height: short to tall": "高度：从矮到高",
  "Height: tall to short": "高度：从高到矮",
  "Cabinet type": "橱柜类型",
  "Base": "底柜",
  "Wall": "吊柜",
  "Tall": "高柜",
  "Accessory": "配件",
  "Drawer Base": "抽屉底柜",
  "Sink Base": "水槽柜",
  "Corner": "转角柜",
  "Moulding": "装饰线条",
  "Trim": "装饰件",
  "Fillers": "填充板",
  "End Panel": "侧板",
  "Wine Rack": "酒架",
  "Wall Cabinets": "吊柜",
  "Base Cabinets": "底柜",
  "Floor cabinets — drawer banks, sink bases, doors and corners.": "地柜——抽屉柜、水槽柜、门柜与转角柜。",
  "Upper cabinets for dishes, glassware and pantry goods.": "用于存放餐具、玻璃器皿与食品的吊柜。",
  "Full-height pantry and utility cabinets, floor to ceiling.": "从地面到天花板的通高食品柜与杂物柜。",
  "Accessible-height cabinets designed for universal design.": "为通用设计打造的无障碍高度橱柜。",
  "Bathroom vanity bases with sink and storage options.": "带水槽与储物选项的浴室柜。",
  "Crown molding, fillers, end panels, shelves and trim.": "顶角线、填充板、侧板、层板与装饰件。",
  "Browse cabinets in this category.": "浏览此分类中的橱柜。",

  // ---- Door styles -----------------------------------------------------
  "Coming soon": "即将上市",
  "Specification reference": "规格参考",
  "Show room scene": "显示空间实景",
  "Show door close-up": "显示门板特写",
  "Door-color preview": "门板颜色预览",
  "Room scene": "空间实景",
  "Kitchen image unavailable in this browser": "此浏览器无法显示厨房图片",
  "Frame Profile": "门框型材",
  "Rail": "横框",
  "Stile": "竖框",
  "Center Rail": "中横框",
  "Profile": "型材",
  "About This Profile": "关于此型材",
  "This finish is documented by the manufacturer as coming soon. It is not yet available to order.":
    "制造商资料显示此饰面即将上市，目前尚不可订购。",
  "This finish is documented by the manufacturer. It will become available to order only after a verified positive supplier price is published.":
    "此饰面已收录于制造商资料。只有在核实并发布供应商正价后才会开放订购。",
  "Source": "来源",
  "Not available for catalog, cart, or Designer selection yet.": "目前尚不可加入目录、购物车或设计器。",
  "Search by name, color or series…": "按名称、颜色或系列搜索…",
  "Door style filter": "门板款式筛选",
  "Clear all filters": "清除所有筛选",
  "Cabinet color line": "橱柜颜色系列",
  "Choose a door color first": "先选择门板颜色",
  "finishes, light to deep.": "饰面，从浅到深。",
  "White to deep finishes, six door samples at a time.": "从白色到深色饰面，每页展示六个门板样品。",
  "Cabinet color line pages": "橱柜颜色系列分页",
  "Show previous six cabinet colors": "显示前六个橱柜颜色",
  "Show next six cabinet colors": "显示后六个橱柜颜色",
  "Door color line from light to deep": "门板颜色系列，从浅到深",
  "Show": "显示",
  "kitchen preview": "厨房预览",
  "Selected kitchen preview": "已选厨房预览",
  "This cabinet scene updates when a new style or color is selected.": "选择新的款式或颜色后，此橱柜场景将随之更新。",
  "View room photos": "查看空间照片",
  "cabinet kitchen preview": "橱柜厨房预览",
  "kitchen": "厨房",
  "Selected door finish": "所选门板饰面",
  "Door Style Profile Guide": "门板款式型材指南",
  "Matching": "同色",
  "Glass": "玻璃",
  "Double": "双",
  "Traditional Panel": "传统面板",
  "European White Oak": "欧式白橡木",
  "White Oak": "白橡木",
  "Syncron Slim Cava SCM": "同步窄边卡瓦 SCM",
  "Carbon Frost": "碳霜",
  "Lumina White": "流明白",
  "Virid Echo": "翠影",
  "Aston Green": "阿斯顿绿",
  "Casselberry White": "卡塞尔伯里白",
  "Casselberry": "卡塞尔伯里",
  "Drism Clear": "清透",
  "Cyber Gray": "赛博灰",
  "Dark Caramel": "深焦糖",
  "Dual White": "双色白",
  "Dual Vesper": "双色晚星",
  "Dove Gray": "鸽灰",
  "Driftwood": "浮木色",
  "Capital Collection reference finishes": "Capital Collection 参考饰面",
  "Not yet orderable": "暂不可订购",
  "These documented manufacturer finishes are shown for specification planning only. They are kept out of the catalog, cart, and Designer until an available supplier line has a verified positive price.":
    "这些已收录的制造商饰面仅用于规格规划。在可供应系列获得经核实的正价之前，不会进入目录、购物车与设计器。",
  "Not sure which profile is right for your project? Each door style has its own character, construction method, and ideal use case. Use this guide to compare profiles and find the perfect fit.":
    "不确定哪种型材适合您的项目？每种门板款式都有独特的风格、结构与理想用途。用本指南比较型材，找到最合适的选择。",
  "Most Popular": "最受欢迎",
  "Modern Favorite": "现代之选",
  "Transitional": "过渡风格",
  "Classic": "经典",
  "Ultra-Modern": "极简现代",
  "Premium": "高端",
  "Construction Type": "结构类型",
  "Best for:": "最适合：",
  "Shaker cabinet doors feature a classic five-piece design with a recessed, flat center panel and a surrounding frame. Their simple, clean lines and durable construction make them a versatile choice that complements both traditional and modern kitchen styles.":
    "摇门橱柜采用经典五件式设计，中间为内凹平板，四周环绕门框。线条简洁、结构耐用，可兼容传统与现代厨房风格。",
  "Any kitchen style — especially transitional and contemporary designs.":
    "适合各种厨房风格——尤其是过渡风格与现代设计。",
  "The Slim Shaker (also called Skinny Shaker) is a refined take on the classic Shaker profile with dramatically narrower rails and stiles — typically 1/2\" to 1\". The thinner frame exposes more of the center panel, creating a sleek, minimal look that is ideal for modern and contemporary kitchens.":
    "窄边摇门（也称细框摇门）是经典摇门的精致演绎，横框与竖框明显更窄，通常为 1/2 至 1 英寸。更细的框架露出更多中板，营造利落极简的外观，非常适合现代厨房。",
  "Modern, minimalist, and European-inspired kitchen designs.": "现代、极简与欧式厨房设计。",
  "The Double Shaker profile adds a second inner rail to the classic Shaker door, creating a step or dual-panel effect. This extra detail adds depth, striking shadow lines, and a sophisticated architectural feel — making it a popular choice for transitional and upscale kitchen designs.":
    "双框摇门在经典摇门基础上增加一道内横框，形成阶梯或双面板效果。这一细节带来层次、醒目的阴影线与精致的建筑感，是过渡风格和高端厨房的热门选择。",
  "Transitional kitchens, custom built-ins, and high-end bathroom vanities.":
    "过渡风格厨房、定制嵌入式柜体与高端浴室柜。",
  "Raised Panel cabinets feature a center panel that sits higher than the surrounding door frame, creating a distinctive three-dimensional, sculpted look. This classic, architectural style offers depth, shadow lines, and elegant detailing, making it a popular choice for traditional, transitional, and formal design spaces.":
    "凸面板橱柜的中板高于四周门框，形成独特的三维雕刻效果。这一经典建筑风格富有层次、阴影线与优雅细节，适合传统、过渡与正式空间。",
  "Traditional kitchens, formal dining rooms, home offices, and master bathrooms.":
    "传统厨房、正式餐厅、家庭办公室与主卫。",
  "A slab cabinet door is a solid, flat piece of material like wood or laminate, with no raised panels, frames, or decorative molding. It is completely smooth and has clean lines, giving kitchens a very modern, minimalist look.":
    "平板橱柜门是一整块平整材料，如木材或饰面板，没有凸起面板、门框或装饰线条。表面完全平滑、线条利落，赋予厨房鲜明的现代极简外观。",
  "Modern, minimalist, and European-style kitchens with integrated or push-to-open hardware.":
    "现代、极简与欧式厨房，搭配隐藏式或按压开启五金。",
  "The Beaded profile adds a small decorative bead (a narrow routed groove) along the inner edge of the door frame, where the stiles and rails meet the center panel. This subtle detail adds a cottage, farmhouse, or craftsman character to an otherwise simple flat or recessed panel door.":
    "珠边型材在门框内缘、即竖框与横框连接中板处，加入细窄的装饰凹槽。这一低调细节为原本简洁的平板或内凹门板增添乡村、农舍或工匠风格。",
  "Farmhouse, cottage, and craftsman-style kitchens.": "农舍、乡村与工匠风格厨房。",
  "Inset cabinet doors are set flush inside the cabinet frame, showing the frame around the door. This gives a traditional, high-end look but requires precise craftsmanship to ensure they fit perfectly.":
    "嵌入式橱柜门与柜体框架齐平安装，四周露出框架，呈现传统高端质感，但需要精准工艺才能完美贴合。",
  "High-end custom kitchens where a furniture-grade, built-in aesthetic is the priority.":
    "注重家具级嵌入式美感的高端定制厨房。",
  "Framed cabinets have a face frame attached to the front of the box, which adds sturdiness and provides a traditional look. Frameless cabinets, also known as European style, don't have that frame, which gives you easier access and a more modern, seamless appearance.":
    "有框橱柜在箱体正面加装面框，结构更稳固，呈现传统外观。无框橱柜也称欧式橱柜，没有面框，取放更方便，外观更现代、简洁。",
  "Framed: traditional and transitional kitchens. Frameless: modern, contemporary, and European-style kitchens.":
    "有框：传统与过渡风格厨房。无框：现代、当代与欧式厨房。",

  // ---- About / Contact -------------------------------------------------
  "A practical place to plan a cabinet project.": "一个务实规划橱柜项目的平台。",
  "Old Guys Cabinetry brings a cabinet catalog, kitchen design tools, and an affiliate and dealer network together so homeowners and trade professionals can take a project from selection to a supported next step.":
    "Old Guys Cabinetry 将橱柜目录、厨房设计工具以及联盟与经销商网络整合在一起，让房主与专业人士能够从选品顺利推进到有支持的下一步。",
  "What the platform is for": "平台用途",
  "Clearer choices, connected workflows.": "更清晰的选择，更连贯的流程。",
  "A kitchen project involves many decisions. Old Guys Cabinetry is designed to make those decisions easier to organize by keeping product exploration, design activity, and follow-up pathways connected without requiring visitors to start from a blank page.":
    "厨房项目涉及许多决策。Old Guys Cabinetry 将产品浏览、设计操作与后续沟通串联起来，让这些决策更容易梳理，访客也无需从空白页面开始。",
  "Explore the catalog": "浏览产品目录",
  "Browse cabinet styles and related kitchen products in one organized place before you begin a design.":
    "在开始设计前，于一个井然有序的平台浏览橱柜款式和相关厨房产品。",
  "Plan with confidence": "安心规划",
  "Use the kitchen design tools to explore a layout, review selections, and prepare for a conversation with a cabinet professional.":
    "使用厨房设计工具探索布局、检查所选产品，并为与橱柜专业人士的沟通做好准备。",
  "Work through a local network": "借助本地网络",
  "Old Guys Cabinetry supports the affiliate and dealer relationships that help move a project from planning toward an order.":
    "Old Guys Cabinetry 支持联盟伙伴与经销商关系，帮助项目从规划推进到下单。",
  "Start with your project, not a complicated process.": "从您的项目出发，而不是复杂的流程。",
  "Browse cabinet options, begin a room layout, or contact Old Guys Cabinetry when you are ready to discuss a project. The platform is built to help visitors and members work from the same organized information.":
    "浏览橱柜选项、开始规划房间布局，或在准备讨论项目时联系 Old Guys Cabinetry。平台让访客与会员基于同一套有序信息协作。",
  "Browse Cabinets": "浏览橱柜",
  "Open 3D Designer": "打开 3D 设计器",
  "We're here to help with cabinet orders, design questions, affiliate inquiries, and vendor partnerships.":
    "我们随时为您解答橱柜订单、设计问题、联盟咨询与供应商合作事宜。",
  "Phone": "电话",
  "Call or text during business hours": "营业时间内可致电或短信联系",
  "Email": "电子邮件",
  "We respond within 1 business day": "我们在 1 个工作日内回复",
  "Address": "地址",
  "Get directions →": "获取路线 →",
  "Business Hours": "营业时间",
  "Monday – Friday": "周一至周五",
  "9:00 AM – 5:00 PM ET": "上午 9:00 – 下午 5:00（美国东部时间）",
  "Saturday": "周六",
  "By appointment": "预约到访",
  "Sunday": "周日",
  "Closed": "休息",
  "Old Guys Cabinetry is the trade platform connecting cabinet professionals, contractors, interior designers, and homeowners with wholesale cabinet pricing and a full suite of design tools. We are based in Osprey, Florida and serve customers nationwide through our network of affiliate partners and distributor relationships.":
    "Old Guys Cabinetry 是一个贸易平台，为橱柜专业人士、承包商、室内设计师和房主提供批发橱柜价格与完整的设计工具。我们位于美国佛罗里达州奥斯特里，并通过联盟伙伴与经销商网络服务全国客户。",

  // ---- Complete kitchen journey (/kitchens) ------------------------------
  "Start with the whole kitchen": "从整套厨房开始",
  "Plan the kitchen you want to live in.": "规划您理想中的厨房。",
  "Begin with a complete kitchen look, then choose your cabinet line, layout, surfaces, and fixtures. When you are ready, build the plan or request a quote for the full project.":
    "从完整的厨房风格开始，再选择橱柜系列、布局、台面与配件。准备就绪后，构建方案或为整个项目获取报价。",
  "Explore Kitchen Packages": "浏览厨房套餐",
  "Design My Kitchen": "设计我的厨房",
  "A complete bright kitchen with cabinetry, island, countertops, and lighting": "配备橱柜、岛台、台面与照明的明亮完整厨房",
  "A kitchen plan brings cabinet style, layout, surfaces, fixtures, and delivery together.":
    "厨房方案将橱柜风格、布局、台面、配件与配送整合在一起。",
  "Choose a direction": "选择方向",
  "Start with the room, not a single cabinet.": "从整个房间出发，而不是单件橱柜。",
  "Use these complete-kitchen looks to narrow the door style and finish that fit your project. You can compare cabinet lines afterward with the full room in mind.":
    "用这些完整厨房风格缩小门板款式与饰面的选择范围。之后您可以结合整个房间比较不同的橱柜系列。",
  "Bright Shaker": "明亮摇门",
  "Painted & Contemporary": "烤漆与现代",
  "Warm & Traditional": "温暖与传统",
  "A clean, flexible starting point for a complete kitchen plan.": "整洁灵活的起点，适合完整的厨房方案。",
  "Explore cool-toned and streamlined kitchen directions before choosing a cabinet line.":
    "在选定橱柜系列前，探索冷色调与简洁线条的厨房方向。",
  "Explore rich wood and raised-panel looks as part of a complete kitchen concept.":
    "将浓郁木色与凸面板外观作为整体厨房构想的一部分进行比较。",
  "Compare rich wood and raised-panel looks as part of a complete kitchen concept.":
    "将浓郁木色与凸面板外观作为整体厨房构想的一部分进行比较。",
  "Explore Cabinet Styles": "浏览橱柜风格",
  "1. Choose your look": "1. 选择外观",
  "Browse door styles and finishes through real room scenes before building a cabinet list.":
    "通过真实空间实景浏览门板款式与饰面，再构建橱柜清单。",
  "Browse Styles": "浏览风格",
  "2. Start with a package or layout": "2. 从套餐或布局开始",
  "Use a ready-to-customize kitchen package, or begin your own layout in the 3D Designer.":
    "使用可直接定制的厨房套餐，或在 3D 设计器中开始自己的布局。",
  "View Packages": "查看套餐",
  "3. Build the complete quote": "3. 生成完整报价",
  "Bring cabinets, surfaces, fixtures, and delivery information into one complete kitchen request.":
    "将橱柜、台面、配件与配送信息整合为一份完整的厨房需求。",
  "Request a Kitchen Quote": "获取厨房报价",
  "Have room measurements? Start your kitchen plan.": "已有房间尺寸？开始规划您的厨房。",
  "The designer helps organize a complete layout before you request a quote.":
    "设计器可在获取报价前帮助整理完整布局。",
  "Open Kitchen Designer": "打开厨房设计器",
  "Kitchen planning answers": "厨房规划问答",
  "Questions people ask before planning a kitchen.": "规划厨房前，人们常问的问题。",
  "How do I start planning a complete kitchen?": "如何开始规划一套完整厨房？",
  "Start with a kitchen look, then explore a package or build your layout in the kitchen designer.":
    "先选择厨房风格，再浏览套餐，或在厨房设计器中构建布局。",
  "Can I begin with a ready-to-customize kitchen package?": "可以从可直接定制的厨房套餐开始吗？",
  "Yes. Kitchen Packages provide a ready-to-customize starting point that you can use before moving into the design process.":
    "可以。厨房套餐提供可直接定制的起点，您可以在进入设计流程前使用。",
  "What should I have before I begin a kitchen design?": "开始厨房设计前需要准备什么？",
  "You can start with a kitchen style or package. Room measurements help you organize the layout when you open the kitchen designer.":
    "您可以从厨房风格或套餐开始。打开厨房设计器时，房间尺寸能帮助您整理布局。",
  "When should I request a kitchen quote?": "什么时候应该获取厨房报价？",
  "Request a quote after you have selected the kitchen direction, package, or layout you want to discuss for the complete project.":
    "在选定厨房方向、套餐或布局后，即可为整个项目获取报价。",
  "Plan Your Complete Kitchen": "规划您的完整厨房",
  "Explore kitchen styles, complete package ideas, and a guided path from room inspiration to kitchen design and quote.":
    "探索厨房风格与完整套餐构想，以及从空间灵感到厨房设计和报价的引导流程。",
  "complete kitchen inspiration": "完整厨房灵感",

  // ---- Kitchen planning guide (/kitchen-planning) -----------------------
  "Kitchen planning guide": "厨房规划指南",
  "Plan your kitchen with confidence.": "自信规划您的厨房。",
  "Start with your room and the way you live in it. These practical answers make it easier to measure, compare layouts, and build a kitchen plan that works before you choose the finish.":
    "从您的房间和您的生活方式出发。这些实用解答能帮助您更轻松地测量、比较布局，并在挑选饰面之前，构建一个真正可行的厨房方案。",
  "First layouts commonly take about 10–15 minutes.": "初次布局一般约需 10–15 分钟。",
  "A finished kitchen with cabinets, island, and workspace": "配备橱柜、岛台和工作区的成品厨房",
  "Make the room work first. Door style, surfaces, and price follow the layout.":
    "先让房间的规划成立。门板款式、台面和价格都取决于布局。",
  "A practical starting point": "实用的起点",
  "Build the plan in the order the room needs.": "按照房间的实际需要，逐步构建方案。",
  "1. Measure the room": "1. 测量房间",
  "Walls, ceiling height, doors, windows, and openings are enough to begin.":
    "墙面、层高、门、窗和开口的尺寸，足以开始规划。",
  "2. Set the work zones": "2. 划分工作区",
  "Place prep, cook, clean-up, and storage around a practical work triangle.":
    "围绕实用的工作三角，布置备餐、烹饪、清洁和收纳区域。",
  "3. Try the layouts": "3. 尝试不同布局",
  "Compare single-wall, galley, L, U, and island options in the same room.":
    "在同一个房间里比较一字型、走廊型、L 型、U 型和岛台方案。",
  "4. Review the plan": "4. 检查方案",
  "Use the live materials list and quote before asking your local store to review it.":
    "先查看实时材料清单和报价，再请当地门店审核。",
  "Questions, answered": "常见问题解答",
  "Planning your kitchen: the questions everyone asks.": "规划厨房：大家最常问的问题。",
  "Use this guide while you sketch, measure, or place the first cabinets in the designer. The numbers are common planning guidelines—not building code or a final field measurement.":
    "无论您是在勾画草图、测量，还是在设计器中放置第一件橱柜，都可参考本指南。文中的数值是常见的规划准则——并非建筑规范，也不能替代现场最终测量。",
  "Open the 3D Designer": "打开 3D 设计器",
  "Ready to put the plan on your walls?": "准备把方案落到墙面上了吗？",
  "Start with the rough measurements you have. You can revise the layout, style, and cabinet selections as the project develops.":
    "先从现有的粗略尺寸开始。随着项目推进，您可以随时调整布局、风格和橱柜选择。",
  "Plan your kitchen with practical answers about measurements, layouts, work triangles, clearances, corners, storage, and the next steps in the Old Guys Cabinetry designer.":
    "通过关于测量、布局、工作三角、通道间距、转角、收纳以及 Old Guys Cabinetry 设计器后续步骤的实用解答，规划您的厨房。",
  "Start with how you use the kitchen, not the colors. Think about where you prep, cook, clean up, and store things. Then open the designer and lay out those areas on your walls. Style is the easy part once the layout works.":
    "先想清楚您如何使用厨房，而不是先挑颜色。想想您在哪里备餐、烹饪、清洁和收纳，然后打开设计器，把这些区域布置到墙面上。只要布局合理，风格就是最容易的部分。",
  "What do I need to measure?": "我需要测量什么？",
  "Measure each wall, the ceiling height, and every window, door, and opening from the corner. Note where the sink, range, and refrigerator are now. Rough numbers are fine for the first design; your local store confirms exact measurements before anything is ordered.":
    "测量每面墙、层高，以及从墙角量到每扇窗、门和开口的距离。记录水槽、灶台和冰箱目前的位置。第一版设计使用粗略尺寸即可；任何物品下单前，当地门店都会确认精确尺寸。",
  "How long does it take to design my kitchen?": "设计我的厨房需要多长时间？",
  "Most people can make a first complete layout in 10 to 15 minutes. There is no download, and you can save the work, return, and change it whenever you are ready.":
    "大多数人能在 10 到 15 分钟内完成第一版完整布局。无需下载，您可以保存进度、随时回来，并在准备好时继续修改。",
  "What layout is right for my space?": "哪种布局适合我的空间？",
  "It depends on your walls: a single wall, galley, L-shape, U-shape, or any of those with an island. The designer lets you try more than one and compare the resulting cabinet plan side by side.":
    "这取决于您的墙面：一字型、走廊型、L 型、U 型，或在此基础上加装岛台的布局。设计器支持您尝试多种方案，并排比较生成的橱柜方案。",
  "What is the kitchen work triangle?": "什么是厨房工作三角？",
  "It is the path between the sink, range, and refrigerator. A common planning guideline is 4 to 9 feet for each side of the triangle and 13 to 26 feet total, so you are not crossing the room for every step.":
    "它是指水槽、灶台和冰箱之间的动线。常见的规划准则是三角形每条边为 4 到 9 英尺，总长为 13 到 26 英尺，这样您就不必每走一步都横穿整个房间。",
  "How much space do I need between counters or around an island?":
    "台面之间或岛台周围需要多少空间？",
  "Plan on at least 42 inches of walkway for one cook and 48 inches if two people cook together. Also check that dishwasher, oven, and refrigerator doors can open without blocking the walkway.":
    "只有一位烹饪者时，请预留至少 42 英寸的通道；两人同时烹饪时，预留 48 英寸。还要确认洗碗机、烤箱和冰箱的门打开时不会挡住通道。",
  "How do I handle the corners?": "转角处该怎么处理？",
  "Corners are where most kitchens lose storage. Choose an easy-reach corner with a lazy Susan, a blind corner, or a diagonal corner. The designer applies the correct cabinet geometry and fillers so the selected corner fits the walls.":
    "转角是大多数厨房浪费收纳空间的地方。可选择带转盘的易取转角柜、盲转角柜或斜角柜。设计器会应用正确的橱柜几何尺寸和填充板，让所选转角柜贴合墙面。",
  "How do I get enough storage?": "如何获得充足的收纳空间？",
  "Plan deep drawers for pots, a pantry cabinet, a trash pullout next to the sink, and wall cabinets that run toward the ceiling. Decide where everyday items will go before finalizing the layout.":
    "规划存放锅具的深抽屉、一个食品柜、水槽旁的拉出式垃圾桶，以及一路做到接近天花板的吊柜。在最终确定布局前，先想好日常用品放在哪里。",
  "Which cabinet style is most popular?": "哪种橱柜款式最受欢迎？",
  "Shaker remains a popular starting point, followed by flat-panel doors. Warm wood tones and two-tone kitchens are also common. You can try door styles and finishes in the designer while you build the layout.":
    "摇门仍是受欢迎的起点，其次是平板门。温暖木色和双色厨房也很常见。您可以在构建布局时，在设计器中尝试不同的门板款式和饰面。",
  "From the first cabinet you place. The quote and materials list update with each change, including fillers and crown molding where they apply.":
    "从您放置第一件橱柜起就能看到。报价和材料清单会随每次修改更新，包括适用的填充板和顶角线。",
  "Can I see it before I buy?": "购买前能先看效果吗？",
  "Yes. You can inspect the layout in 3D and work with your local Old Guys Cabinetry store on a photo-quality presentation before anything is ordered.":
    "可以。您可以用 3D 查看布局，并在下单前与当地的 Old Guys Cabinetry 门店一起完成照片级的效果演示。",
  "Should I do this myself or work with a designer?": "我应该自己做，还是找设计师合作？",
  "Both work well. Build the first plan yourself in minutes, then let your local Old Guys Cabinetry store review it with you before ordering to catch anything that may need adjustment.":
    "两种方式都很好。您可以先花几分钟做出第一版方案，下单前再让当地的 Old Guys Cabinetry 门店与您一起审核，以便发现任何需要调整的地方。",
};

const ZH_PRODUCT_TOKENS: Array<[RegExp, string]> = [
  [/\bSolid Birch frame \/ veneered center panel\b/gi, "实心桦木门框 / 贴皮中板"],
  [/\bPainted HDF\b/gi, "烤漆高密度板"],
  [/\bPainted MDF\b/gi, "烤漆中密度板"],
  [/\bSolid Birch\b/gi, "实心桦木"],
  [/\bSolid Wood\b/gi, "实木"],
  [/\bPlywood\b/gi, "胶合板"],
  [/\bVeneered\b/gi, "贴皮"],
  [/\bCenter Panel\b/gi, "中板"],
  [/\bEdgeline\b/gi, "边线系列"],
  [/\bEdge\b/gi, "边缘"],
  [/\bPreston\b/gi, "普雷斯顿"],
  [/\bMadison\b/gi, "麦迪逊"],
  [/\bAshford\b/gi, "阿什福德"],
  [/\bAbyss\b/gi, "深渊"],
  [/\bOnyx\b/gi, "缟玛瑙"],
  [/\bGlacier\b/gi, "冰川"],
  [/\bNova\b/gi, "新星"],
  [/\bAura\b/gi, "微光"],
  [/\bZenith\b/gi, "巅峰"],
  [/\bVilla\b/gi, "别墅"],
  [/\bSilva\b/gi, "森林"],
  [/\bNatura\b/gi, "自然"],
  [/\bAlabaster\b/gi, "雪花石膏"],
  [/\bCream\b/gi, "奶油色"],
  [/\bSage\b/gi, "鼠尾草绿"],
  [/\bBirch\b/gi, "桦木"],
  [/\bHDF\b/gi, "高密度板"],
  [/\bMDF\b/gi, "中密度板"],
  [/\bSoft[- ]Close\b/gi, "缓冲静音"],
  [/\bAdjustable Shelves\b/gi, "可调层板"],
  [/\bAdjustable Shelf\b/gi, "可调层板"],
  [/\bFull Height\b/gi, "通高"],
  [/\bGlass Door\b/gi, "玻璃门"],
  [/\bDouble Door\b/gi, "双门"],
  [/\bSingle Door\b/gi, "单门"],
  [/\bDouble Drawer\b/gi, "双抽屉"],
  [/\bThree Drawer\b/gi, "三抽屉"],
  [/\bTwo Drawer\b/gi, "双抽屉"],
  [/\bSingle Drawer\b/gi, "单抽屉"],
  [/\bSink Base\b/gi, "水槽柜"],
  [/\bBase Cabinet\b/gi, "底柜"],
  [/\bWall Cabinet\b/gi, "吊柜"],
  [/\bTall Cabinet\b/gi, "高柜"],
  [/\bRange Hood\b/gi, "抽油烟机"],
  [/\bRaised Panel\b/gi, "凸面板"],
  [/\bSlim Shaker\b/gi, "窄边摇门"],
  [/\bWhite Shaker\b/gi, "白色摇门"],
  [/\bGray Shaker\b/gi, "灰色摇门"],
  [/\bGrey Shaker\b/gi, "灰色摇门"],
  [/\bEspresso Shaker\b/gi, "浓咖啡色摇门"],
  [/\bRaised\b/gi, "凸面"],
  [/\bSlim\b/gi, "窄边"],
  [/\bNavy Blue\b/gi, "海军蓝"],
  [/\bVanity\b/gi, "浴室柜"],
  [/\bPantry\b/gi, "食品柜"],
  [/\bMicrowave\b/gi, "微波炉"],
  [/\bRefrigerator\b/gi, "冰箱"],
  [/\bDishwasher\b/gi, "洗碗机"],
  [/\bCabinet\b/gi, "橱柜"],
  [/\bShaker\b/gi, "摇门"],
  [/\bSlab\b/gi, "平板"],
  [/\bWhite\b/gi, "白色"],
  [/\bBlack\b/gi, "黑色"],
  [/\bGray\b/gi, "灰色"],
  [/\bGrey\b/gi, "灰色"],
  [/\bNavy\b/gi, "海军蓝"],
  [/\bNatural\b/gi, "原木色"],
  [/\bCherry\b/gi, "樱桃木"],
  [/\bEspresso\b/gi, "浓咖啡色"],
  [/\bMaple\b/gi, "枫木"],
  [/\bOak\b/gi, "橡木"],
  [/\bWalnut\b/gi, "胡桃木"],
  [/\bHoney\b/gi, "蜂蜜色"],
  [/\bStone\b/gi, "石材"],
  [/\bTerra\b/gi, "陶土"],
  [/\bCobalt\b/gi, "钴蓝"],
  [/\bBlanc\b/gi, "纯白"],
  [/\bCore\b/gi, "核心"],
  [/\bDoor\b/gi, "门板"],
  [/\bDrawer\b/gi, "抽屉"],
  [/\bShelf\b/gi, "层板"],
  [/\bwith\b/gi, "配"],
];

// Longest phrase first so "Slim Shaker" is not consumed by the shorter
// "Shaker" rule, and "Base Cabinet" wins over the bare "Cabinet".
const ZH_PRODUCT_TOKENS_SORTED = [...ZH_PRODUCT_TOKENS].sort(
  (a, b) => b[0].source.length - a[0].source.length
);

/**
 * Translate a literal English string used in public storefront JSX.
 * Unknown strings are returned untouched rather than half-translated.
 */
export function zhCopy(text: string, lang: string): string {
  if (lang !== "zh" || !text) return text;
  const direct = ZH_COPY[text.trim()];
  if (direct) return direct;
  return text;
}

/**
 * Translate product/collection descriptor text while preserving model codes,
 * dimensions, and any unrecognized brand names.
 */
export function zhProductText(text: string | null | undefined, lang: string): string {
  if (!text) return text ?? "";
  if (lang !== "zh") return text;
  const direct = ZH_COPY[text.trim()];
  if (direct) return direct;
  let out = text;
  for (const [pattern, replacement] of ZH_PRODUCT_TOKENS_SORTED) {
    out = out.replace(pattern, replacement);
  }
  // English tokens arrive separated by spaces. Once they are Chinese, those
  // spaces read as broken word gaps, so collapse them between CJK characters.
  out = out.replace(/(?<=[\u3400-\u9fff])\s+(?=[\u3400-\u9fff])/g, "");
  // Localize punctuation that belongs to the descriptor, not to a model code.
  out = out.replace(/\s*\(/g, "（").replace(/\)/g, "）");
  return out;
}
