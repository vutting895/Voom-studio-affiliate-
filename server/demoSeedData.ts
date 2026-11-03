export interface DemoScriptScene {
  scene_number: number;
  duration_seconds: number;
  visual_description: string;
  voiceover_line: string;
  on_screen_text: string;
}

export interface DemoVideoProjectRecord {
  id: string;
  product_link: string;
  marketplace?: "shopee" | "lazada";
  product_name?: string;
  brand?: string;
  price?: string;
  key_benefits?: string[];
  target_audience?: string;
  tone?: string;
  hook?: string;
  voiceover_text?: string;
  video_prompt?: string;
  script_scenes?: DemoScriptScene[];
  caption_tiktok?: string;
  caption_youtube?: string;
  caption_instagram?: string;
  caption_facebook?: string;
  hashtags?: string[];
  video_url?: string;
  channels?: ("tiktok" | "youtube" | "instagram" | "facebook")[];
  auto_post?: boolean;
  status: "analyzing" | "script_ready" | "rendering" | "ready" | "failed";
  error?: string;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface DemoScheduledPostRecord {
  id: string;
  project_id: string;
  product_name?: string;
  platform: "tiktok" | "youtube" | "instagram" | "facebook";
  caption?: string;
  video_url?: string;
  scheduled_at?: string;
  status: "queued" | "posted" | "failed" | "needs_connection";
  published_url?: string;
  error?: string;
  attempts?: number;
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface DemoUserRecord {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "user";
  created_date: string;
  updated_date: string;
  created_by_id?: string;
}

export interface ResolvedAffiliateBootState {
  videoProjects: DemoVideoProjectRecord[];
  scheduledPosts: DemoScheduledPostRecord[];
  users: DemoUserRecord[];
  deletedVideoProjects: Array<[string, DemoVideoProjectRecord]>;
  deletedScheduledPosts: Array<[string, DemoScheduledPostRecord]>;
  source: "persisted_snapshot" | "clean_database_init" | "demo_seed_local";
}

const DEMO_VIDEO_PROJECTS: ReadonlyArray<DemoVideoProjectRecord> = [
  {
    id: "vp_8849201a",
    product_link: "https://shopee.co.th/brass-artisan-pot-thai-kitchen-i.284910.99412",
    marketplace: "shopee",
    product_name: "หม้อทองเหลืองแท้ตีมือ 2 หู สำหรับต้มและแกงไทยโบราณ",
    brand: "Siam Brass Craft",
    price: "฿1,990",
    key_benefits: [
      "กระจายความร้อนสม่ำเสมอ ร้อนไว ประหยัดไฟ",
      "งานตีมือช่างไทยแท้ หนาพิเศษ ทนทานนานนับสิบปี",
      "ทำอาหารคาวและขนมไทยได้หอมอร่อย ไม่ติดก้นหม้อ",
    ],
    target_audience: "คนรักการทำอาหารไทย คาเฟ่ขนมไทย และแม่บ้านยุคใหม่",
    tone: "อบอุ่น น่าเชื่อถือ ป้ายยาของใช้ในครัวคุณภาพพรีเมียม",
    hook: "ใครชอบทำแกงหรือขนมไทย ต้องดูหม้อทองเหลืองใบนี้เลย กระจายความร้อนดีมาก!",
    voiceover_text:
      "ไม่ต้องเหนื่อยขัดหม้อดำอีกต่อไป แค่เปลี่ยนมาใช้หม้อทองเหลืองแท้ตีมือใบนี้ ร้อนไว กระจายความร้อนทั่วถึง ต้มแกงก็หอม ทำขนมไทยก็ไม่ติดก้นหม้อ กดสั่งที่ตะกร้าเหลืองซ้ายมือได้เลยวันนี้มีโปรส่งฟรี!",
    video_prompt:
      "Close-up cinematic shot of a Thai creator holding a gleaming handcrafted golden brass cooking pot in a sunlit modern kitchen, warm steam rising, 9:16 vertical video.",
    script_scenes: [
      {
        scene_number: 1,
        duration_seconds: 3,
        visual_description: "ครีเอเตอร์ถือหม้อทองเหลืองโชว์หน้ากล้องในครัวแสงธรรมชาติ",
        voiceover_line: "ใครชอบทำแกงหรือขนมไทย ต้องดูหม้อทองเหลืองแท้ตีมือใบนี้เลย!",
        on_screen_text: "หม้อทองเหลืองแท้ ตีมือช่างไทย",
      },
      {
        scene_number: 2,
        duration_seconds: 5,
        visual_description: "ซูมเนื้อทองเหลืองหนาเงางาม ขณะตั้งไฟอ่อนๆ",
        voiceover_line: "กระจายความร้อนไวและสม่ำเสมอมาก ทำขนมไม่ติดก้นหม้อ ล้างทำความสะอาดง่ายสุดๆ",
        on_screen_text: "ร้อนไว ไม่ติดหม้อ ทนทาน 10 ปี+",
      },
      {
        scene_number: 3,
        duration_seconds: 4,
        visual_description: "ชี้ไปที่ปุ่มปักตะกร้าด้านล่างซ้ายพร้อมรอยยิ้ม",
        voiceover_line: "พิกัดปักตะกร้าเหลืองซ้ายมือ ราคาพิเศษ 1,990 บาท รีบกดก่อนของหมดนะ!",
        on_screen_text: "กดตะกร้าเหลือง ฿1,990 ส่งฟรี",
      },
    ],
    caption_tiktok:
      "ไม่ต้องเหนื่อยแพ็คของ แค่ใช้ระบบนี้ดึงคลิปมาตัดต่อใหม่พร้อมปักตะกร้าให้เลย หม้อทองเหลืองแท้ตีมือ #ปักตะกร้า #นายหน้าTikTok #ของใช้ในครัว #Shopeeป้ายยา",
    caption_youtube:
      "รีวิวหม้อทองเหลืองแท้ตีมือ ร้อนไว ไม่ติดก้นหม้อ เหมาะกับครัวไทยยุคใหม่ #Shorts #ครัวไทย",
    caption_instagram:
      "ยกระดับห้องครัวด้วยหม้อทองเหลืองแท้ตีมือ เงางาม กระจายความร้อนดีเยี่ยม พิกัดในลิงก์หน้าโปรไฟล์",
    caption_facebook:
      "หม้อทองเหลืองแท้ 2 หู งานช่างไทย หนาพิเศษ ร้อนไว ทำแกงและขนมไทยอร่อยขึ้นทันตา",
    hashtags: ["#ปักตะกร้า", "#นายหน้าTikTok", "#ของใช้ในครัว", "#รีวิวของดีบอกต่อ"],
    video_url: "https://assets.mixkit.co/videos/preview/mixkit-woman-cooking-in-a-bright-kitchen-42425-large.mp4",
    channels: ["tiktok", "youtube", "instagram"],
    auto_post: false,
    status: "ready",
    created_date: "2026-10-30T08:15:00Z",
    updated_date: "2026-10-30T08:18:22Z",
    created_by_id: "usr_01",
  },
  {
    id: "vp_7721904b",
    product_link: "https://www.lazada.co.th/products/ergonomic-mesh-chair-pro-i4910283.html",
    marketplace: "lazada",
    product_name: "เก้าอี้สุขภาพ Ergonomic รองรับสรีระ ปรับเอน 135 องศา ตาข่ายระบายอากาศ",
    brand: "ErgoWork Thailand",
    price: "฿3,490",
    key_benefits: [
      "Lumbar Support ปรับระดับดันหลังส่วนล่าง ลดปวดเอว",
      "ผ้าตาข่าย Korean Mesh ระบายอากาศ นั่งนานไม่ร้อน",
      "ที่วางแขน 3D และที่พักเท้าพับเก็บได้ในตัว",
    ],
    target_audience: "ชาวออฟฟิศ Work From Home สายเขียนโค้ด และเกมเมอร์",
    tone: "กระชับ ทันสมัย แก้ปัญหาปวดหลังตรงจุด",
    hook: "นั่งทำงานวันละ 8 ชั่วโมงแล้วปวดหลังอยู่ใช่ไหม? เปลี่ยนเก้าอี้ตัวเดียวจบ!",
    voiceover_text:
      "ชาวออฟฟิศที่นั่งหน้าคอมนานๆ จนปวดเอว ต้องลองเก้าอี้ Ergonomic ตัวนี้เลย มี Lumbar Support ดันหลังตรงจุด ผ้าตาข่ายระบายอากาศไม่ร้อนหลัง เอนนอนพักสายตาได้ถึง 135 องศา กดตะกร้าซ้ายมือได้เลย!",
    video_prompt:
      "Modern home office setup with an ergonomic mesh chair, smooth camera pan highlighting adjustable lumbar support and breathable mesh back, 9:16 vertical video.",
    script_scenes: [
      {
        scene_number: 1,
        duration_seconds: 3,
        visual_description: "ภาพคนนั่งทำงานจับหลังตัวเองด้วยอาการเมื่อยล้า ก่อนสลับมาที่เก้าอี้ตัวใหม่",
        voiceover_line: "นั่งทำงานวันละ 8 ชั่วโมงแล้วปวดหลังอยู่ใช่ไหม?",
        on_screen_text: "บอกลาอาการปวดหลังออฟฟิศซินโดรม",
      },
      {
        scene_number: 2,
        duration_seconds: 5,
        visual_description: "สาธิตการปรับพนักพิงหลัง 135 องศา และพนักพิงศีรษะ",
        voiceover_line: "ตัวนี้มี Lumbar Support รับสรีระเอวเป๊ะ ตาข่ายโปร่งสบาย ไม่เก็บความร้อน",
        on_screen_text: "รองรับสรีระ ระบายอากาศดีเยี่ยม",
      },
    ],
    caption_tiktok:
      "ชาว WFH ต้องมี! เก้าอี้เพื่อสุขภาพนั่งสบายไม่ปวดเอว เอนนอนได้ 135 องศา #เก้าอี้สุขภาพ #จัดโต๊ะคอม #ปักตะกร้า",
    caption_youtube: "รีวิวเก้าอี้ Ergonomic งบ 3 พันต้นๆ คุ้มไหมสำหรับคนนั่งทำงานนาน #Shorts",
    caption_instagram: "ไอเท็มช่วยชีวิตชาวออฟฟิศ เก้าอี้ Ergonomic ดีไซน์มินิมอล นั่งสบายตลอดวัน",
    caption_facebook: "ลดอาการปวดหลังจากการทำงานด้วยเก้าอี้สุขภาพ ErgoWork ปรับได้ทุกสัดส่วน",
    hashtags: ["#เก้าอี้สุขภาพ", "#จัดโต๊ะคอม", "#WorkFromHome", "#ปักตะกร้า"],
    video_url: "https://assets.mixkit.co/videos/preview/mixkit-man-working-on-his-laptop-at-home-41768-large.mp4",
    channels: ["tiktok", "facebook"],
    auto_post: false,
    status: "script_ready",
    created_date: "2026-10-30T14:20:00Z",
    updated_date: "2026-10-30T14:21:10Z",
    created_by_id: "usr_01",
  },
  {
    id: "vp_5510398c",
    product_link: "https://shopee.co.th/wireless-lavalier-mic-typec-noise-cancel-i.88312.11902",
    marketplace: "shopee",
    product_name: "ไมค์ไร้สายหนีบปกเสื้อ ตัดเสียงรบกวน AI ชาร์จเคสใช้ได้ 24 ชม.",
    brand: "SoundFlow Studio",
    price: "฿590",
    key_benefits: [
      "ชิปตัดเสียงรบกวนรอบข้างอัตโนมัติ เสียงคมชัดระดับสตูดิโอ",
      "เสียบตัวรับสัญญาณเข้ามือถือใช้ได้ทันที ไม่ต้องลงแอป",
      "ระยะรับส่งสัญญาณไกล 30 เมตร แบตอึดพร้อมกล่องชาร์จ",
    ],
    target_audience: "แม่ค้าไลฟ์สด นายหน้า TikTok และครีเอเตอร์สายรีวิว",
    tone: "ตื่นเต้น เทียบเสียงก่อน-หลังชัดเจน ปิดการขายไว",
    hook: "ลองฟังเสียงตอนยังไม่เปิดโหมดตัดเสียงรบกวน กับตอนเปิดแล้ว ต่างกันขนาดนี้ในงบหลักร้อย!",
    voiceover_text:
      "ใครอัดคลิปขายของนอกบ้านแล้วเสียงลมเข้าฟังไม่รู้เรื่อง แนะนำไมค์ไร้สายตัวนี้เลย เสียบปุ๊บใช้ได้ปั๊บ ตัดเสียงรบกวนเนียนกริบ เสียงพูดชัดใสเหมือนอัดในห้องส่ง กดสั่งที่ตะกร้าเหลืองได้เลย!",
    video_prompt:
      "Creator testing a sleek compact wireless lavalier microphone clipped to collar outdoors, clean audio waveform overlay, 9:16 vertical format.",
    script_scenes: [
      {
        scene_number: 1,
        duration_seconds: 4,
        visual_description: "ทดสอบเสียงพูดกลางแจ้งเปรียบเทียบตอนเปิดโหมดตัดเสียงรบกวน",
        voiceover_line: "ลองฟังความต่างของเสียงตอนเปิดโหมด AI Noise Cancel ดูสิ ชัดกริบ!",
        on_screen_text: "ทดสอบไมค์ไร้สาย งบ 590.-",
      },
      {
        scene_number: 2,
        duration_seconds: 4,
        visual_description: "โชว์เคสชาร์จขนาดพกพาและหัวเสียบ Type-C",
        voiceover_line: "เสียบตูดชาร์จมือถือปุ๊บ อัดคลิปปักตะกร้าได้ทันที แบตอึด 24 ชั่วโมง",
        on_screen_text: "เสียบใช้ได้ทันที ไม่ต้องเชื่อมบลูทูธ",
      },
    ],
    caption_tiktok:
      "ตัวช่วยนายหน้า TikTok เสียงชัดยอดขายพุ่ง! ไมค์ไร้สายตัดเสียงรบกวนงบหลักร้อย #ไมค์ไร้สาย #อุปกรณ์ไลฟ์สด #นายหน้าTikTok",
    caption_youtube: "ทดสอบไมค์ไร้สายงบ 590 บาท ตัดเสียงรบกวนได้จริงไหม? #Shorts",
    caption_instagram: "พกตัวเดียวจบ อัดรีวิวคาเฟ่หรือกลางแจ้งเสียงก็ใสกริบ",
    caption_facebook: "ไมค์ไร้สายหนีบปกเสื้อพร้อมกล่องชาร์จ ตัดเสียงรบกวนอัตโนมัติ",
    hashtags: ["#ไมค์ไร้สาย", "#นายหน้าTikTok", "#อุปกรณ์ถ่ายคลิป", "#ปักตะกร้า"],
    video_url: "https://assets.mixkit.co/videos/preview/mixkit-girl-recording-a-video-blog-with-her-smartphone-41344-large.mp4",
    channels: ["tiktok", "youtube"],
    auto_post: false,
    status: "ready",
    created_date: "2026-10-31T01:05:00Z",
    updated_date: "2026-10-31T01:09:45Z",
    created_by_id: "usr_01",
  },
];

const DEMO_USERS: ReadonlyArray<DemoUserRecord> = [
  {
    id: "usr_01",
    email: "suwapat787@gmail.com",
    full_name: "Suwapat Affiliate Lead",
    role: "admin",
    created_date: "2026-09-01T00:00:00Z",
    updated_date: "2026-10-31T00:00:00Z",
  },
  {
    id: "usr_02",
    email: "ops.alpha@paktakra.com",
    full_name: "Nattapong Fleet Operator",
    role: "user",
    created_date: "2026-09-14T10:30:00Z",
    updated_date: "2026-10-29T16:15:00Z",
  },
  {
    id: "usr_03",
    email: "content.beta@paktakra.com",
    full_name: "Pimchanok Script Specialist",
    role: "user",
    created_date: "2026-10-02T09:00:00Z",
    updated_date: "2026-10-30T11:45:00Z",
  },
];

export function normalizeUnverifiedScheduledPost(
  post: DemoScheduledPostRecord
): DemoScheduledPostRecord {
  const { published_url: _unverifiedPublishedUrl, ...safePost } = post;
  if (post.status === "posted") {
    return {
      ...safePost,
      status: "needs_connection",
      published_url: undefined,
      error:
        "Legacy publication status is unverified; provider confirmation is required.",
    };
  }
  return { ...safePost, published_url: undefined };
}

export function createDemoSeedState(): {
  videoProjects: DemoVideoProjectRecord[];
  scheduledPosts: DemoScheduledPostRecord[];
  users: DemoUserRecord[];
} {
  return {
    videoProjects: JSON.parse(JSON.stringify(DEMO_VIDEO_PROJECTS)) as DemoVideoProjectRecord[],
    scheduledPosts: [],
    users: JSON.parse(JSON.stringify(DEMO_USERS)) as DemoUserRecord[],
  };
}

export function resolveInitialAffiliateState(params: {
  nodeEnv?: string;
  persistenceConfigured: boolean;
  persistedState: {
    videoProjects?: unknown[];
    scheduledPosts?: unknown[];
    users?: unknown[];
    deletedVideoProjects?: Array<[string, unknown]>;
    deletedScheduledPosts?: Array<[string, unknown]>;
  } | null;
}): ResolvedAffiliateBootState {
  const { nodeEnv = "development", persistenceConfigured, persistedState } = params;

  if (persistenceConfigured) {
    if (persistedState) {
      return {
        videoProjects: Array.isArray(persistedState.videoProjects)
          ? (persistedState.videoProjects as DemoVideoProjectRecord[])
          : [],
        scheduledPosts: Array.isArray(persistedState.scheduledPosts)
          ? (persistedState.scheduledPosts as DemoScheduledPostRecord[]).map(
              normalizeUnverifiedScheduledPost
            )
          : [],
        users: Array.isArray(persistedState.users)
          ? (persistedState.users as DemoUserRecord[])
          : [],
        deletedVideoProjects: (persistedState.deletedVideoProjects || []).map(
          ([id, record]) => [id, record as DemoVideoProjectRecord]
        ),
        deletedScheduledPosts: (persistedState.deletedScheduledPosts || []).map(
          ([id, record]) => [
            id,
            normalizeUnverifiedScheduledPost(record as DemoScheduledPostRecord),
          ]
        ),
        source: "persisted_snapshot",
      };
    }

    // First database-backed boot starts clean; demo seed records are never mixed into customer data.
    return {
      videoProjects: [],
      scheduledPosts: [],
      users: [],
      deletedVideoProjects: [],
      deletedScheduledPosts: [],
      source: "clean_database_init",
    };
  }

  if (nodeEnv === "production") {
    throw new Error(
      "Supabase persistence is required in production. Configure SUPABASE_URL and SUPABASE_SERVICE_ROLE_KEY."
    );
  }

  const demoSeed = createDemoSeedState();
  return {
    ...demoSeed,
    deletedVideoProjects: [],
    deletedScheduledPosts: [],
    source: "demo_seed_local",
  };
}
