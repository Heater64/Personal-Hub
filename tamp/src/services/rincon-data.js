/* ==========================================
   Personal Hub v2 — Rincón Data
   Galería de atardeceres, memes y datos SPB
   ========================================== */

import { mediaUrl } from './media.service.js';

export const GALLERY_FOLDERS = {
  "Atardeceres": [
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355903/20260505_070212_sgkvy2.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355904/20260425_070118_c8t3kj.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355904/20260313_190837_aib1zt.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355905/20260131_182652_h5gqlm.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355905/20260210_080032_jobag2.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355905/20260313_072301_qrnboi.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355905/20251220_174233_1_lehzxv.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355906/20260130_182040_sp3qth.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355905/20260430_234216_u7qf2v.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778355906/20251211_175213_1_u8khuv.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450227_chbdr5.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450220_rzduse.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450221_qxulyt.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450222_kj51bc.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450219_lwa8od.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450218_em0pnk.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450217_pwjesq.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450223_dgcrpu.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353785/6050762318045450216_gwc122.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353786/6050762318045450215_1_tpqalm.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1778353786/6050762318045450226_agq2lo.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1783103541/5922494403945631596_lwqef8.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1783103541/5926900567944925253_v3yyhh.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1783103541/5926900567944925254_ygf4wm.jpg"
  ],
  "Te amo👑": [
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1779995342/video5821142400889790149_rueytb.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1779995254/video5821142400889790150_hzrdbr.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1779995342/video5821142400889790151_sl6h3e.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1779995503/video5821142400889790153_1_auvfsc.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1779995259/video5821142400889790148_pqiwwn.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1783252994/video5931306366412005204_fr36uy.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1784299721/video5960527339619097496_qfw8ne.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1784300673/video5967786976810638627_tilj4s.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123651/Memes_favoritos_-1_guzqtm.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123652/Memes_favoritos_-3_cotmqd.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777132934/bailesnowman.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123650/Memes_favoritos_-11_a2qajj.mp4"
  ],
  "Momentos": [
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777747760/5199564237372592635_eqj9v5.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766240/5913325400387948133_1_t6a24g.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766239/5913325400387948134_efteqk.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766239/5913325400387948135_diq97c.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766238/5913325400387948138_ryirj6.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766238/5913325400387948137_i6fcp2.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766238/5913325400387948139_qdgn0l.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1782766238/6046582610491806111_mx6qc3.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1783252673/5931306366871997939_mpvodw.jpg"
  ]
};

export const MEME_FOLDERS = {
  "Gatos": [
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777123664/Gatosencama_m3esg5.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777135720/CurriculumGatos_tixrwq.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777136105/524724027_18073028165474541_832400577264050365_n_ja2eg2.jpg",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777134958/gatitos_tm31wg.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777134958/Estos_son_los_gatos_carpinteros_z4i9jw.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777134958/Da%C3%B1oFisicoVsEmocionalGato_jvksb6.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777134957/MichisCancioncitaJAJAJJA_jdwrp2.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777134957/MiewMauwLalalalala_hxoqki.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777134957/gatito_isgr4b.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745737/gatitoooo_qyrpil.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745737/gatitoo_e2hlko.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745737/gatomonisimo_ralmhk.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745738/gatito_son_flores_mqcl6a.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745740/gatosandia_ytsfdw.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745741/gato_vyikst.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745742/gatitooo_f0elmx.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745742/Otrogato_mfk3jj.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745744/gatitomonoo_bui2gq.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745739/gatitooooo_r3sp86.mp4"
  ],
  "Minecraft": [
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777123664/MinecraftUs_f4yeux.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777123664/MemeAvion_rv5b8a.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777136536/474557684_17994811340751873_655058973688064320_n_a4xwdu.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777137778/comidaMinecraft_s0ba1p.jpg",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777137778/CuentaBancaria_iysvsu.jpg",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777136544/Waterdrop_iqvfx4.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777137777/Nosotros_en_otra_vida_ge9znv.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777137779/Pov_vas_a_minar_con_tu_novia_twqri8.mp4"
  ],
  "Spiderman": [
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777132934/Spidermaaaan.mp4"
  ],
  "Random": [
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777123664/GorditoJoker_q6ntdf.png",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777123664/Peeerry_kvgggd.png",
    "https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777123664/Refri_ztpbvv.jpg",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123652/Memes_favoritos_-4_g2dugy.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123650/Memes_favoritos_-5_y6tem1.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123652/Memes_favoritos_-6_o3hsbs.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123651/Memes_favoritos_-7_ywahm1.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123651/Memes_favoritos_-8_swf6ib.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123650/Memes_favoritos_-9_cfnetd.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123651/Memes_favoritos_-10_u2uk0l.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123651/Memes_favoritos_-12_gy0tet.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777123652/Memes_favoritos_o5honc.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745736/gorila_g8drhe.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745737/futbol_xrayua.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745738/gorilaandando_luousk.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745738/gritogallina_qftzme.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745739/pezglobo_atprlu.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745740/susto_xokceo.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745743/hombresbelike_jok7ea.mp4",
    "https://res.cloudinary.com/dcsent4fs/image/upload/v1779995986/Captura_de_pantalla_2026-05-28_141550_zzw4cc.png"
  ],
  "Gravity Falls": [
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777744533/gravityfalls_cancion_bfj4zz.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745739/I_love_Gravity_Falls_bam278.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745739/Hubiera_sido_Muy_bueno_ax5dl3.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745745/Gravity_Falls_Beauty_hknw8n.mp4"
  ],
  "Que monoo": [
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745737/conejito_icvk2v.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745738/perritocruasant_mpvn4n.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745739/perrito_u87752.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745743/perritooo_gqdrkf.mp4",
    "https://res.cloudinary.com/dcsent4fs/video/upload/v1777745738/perroalmohada_ywhcfb.mp4"
  ]
};

// Datos estáticos conservados como archivo inactivo de Curiosidades.
export const SPB_DATA = {
  intro: "San Juan Pueblo es una vibrante aldea del municipio de La Masica, en el departamento de Atlántida, Honduras. Situada entre Tela y La Ceiba, esta comunidad de aproximadamente 10,000–15,000 habitantes se fundó alrededor de 1881 y originalmente se llamaba 'San Juan Caite'. Hoy es un próspero centro comercial y agroindustrial, famoso por las aguas cristalinas del río San Juan, su espíritu resiliente y sus tradiciones hondureñas.",
  quickStats: [
    { icon: 'mountain', label: 'Río San Juan', sub: 'Atractivo principal' },
    { icon: 'calendar-days', label: '1881', sub: 'Año de fundación' },
    { icon: 'users', label: '~15,000', sub: 'Habitantes aprox.' },
    { icon: 'soccer-ball', label: 'Carlos Calderón', sub: 'Estadio local' }
  ],
  timeline: [
    { year: '1881', desc: 'Fundación (según tumba de 1914 en el cementerio).' },
    { year: '1917', desc: 'Llamada "San Juan Caite" (caite = sandalia).' },
    { year: '1924', desc: 'Reconocido como caserío de La Masica.' },
    { year: '1972', desc: 'Pasa la carretera CA-13.' },
    { year: '1974', desc: 'Repoblamiento masivo tras Huracán Fifí.' },
    { year: '2013', desc: '36 sismos, 140 casas destruidas, 0 víctimas.' },
    { year: 'Desde 1996', desc: 'Tres intentos fallidos de ser municipio.' }
  ],
  curiosidades: [
    { icon: 'mountain', titulo: 'Río San Juan: el corazón del pueblo', texto: 'Las aguas frescas y cristalinas del río San Juan atraviesan la comunidad y sirven como centro de recreación.' },
    { icon: 'calendar-days', titulo: 'Fundación y nombre original', texto: 'Originalmente se llamaba "San Juan Caite" (de "caite", sandalia).' },
    { icon: 'wind', titulo: 'Resiliencia tras el Huracán Fifí', texto: 'En 1974 el huracán devastó la región pero provocó un repoblamiento masivo.' },
    { icon: 'flame', titulo: 'Enjambre sísmico de 2013', texto: '36 sismos de magnitud entre 3.1 y 5.6. 140 casas destruidas, cero víctimas.' },
    { icon: 'landmark', titulo: 'Tres intentos fallidos de ser municipio', texto: 'Requieren 30,000 habitantes y 40 km². Actualmente tienen ~15,000 y 5 km².' },
    { icon: 'message-square', titulo: 'Significado en lengua tolupán', texto: '"Xantun" o "Xan" significa "río entre montañas".' },
    { icon: 'map-pin', titulo: 'En la ruta entre dos ciudades', texto: 'Se ubica a 55 km al oeste de La Ceiba, justo en el corredor entre Tela y La Ceiba por la carretera CA-13.' },
    { icon: 'crown', titulo: 'Cuna de emprendedores', texto: 'Es conocida como una de las comunidades más prósperas de La Masica, famosa por sus comercios, baleadas y su gente trabajadora.' },
    { icon: 'users', titulo: 'La Masica en cifras', texto: 'El municipio supera los 33,000 habitantes (2022) y debe su nombre al árbol "masica", cuyo fruto se usa para hacer atoles y dulces.' }
  ],
  comidas: ['Baleada', 'Casamiento', 'Taco hondureño', 'Frijol con pico', 'Sopa de Caracol', 'Yuca con Chicharrón', 'Tapado', 'Riguas', 'Tamalitos de elote', 'Atol'],
  galeriaSPB: [
    { src: 'https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777139714/RioSanjuan_hby0wz.jpg', caption: 'Río San Juan' },
    { src: 'https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777139715/SanJuan_hbfrrb.jpg', caption: 'Paisaje del pueblo' },
    { src: 'https://res.cloudinary.com/dcsent4fs/image/upload/q_auto,f_auto,w_800/v1777139823/2jnguoiwhtlinyh_ncbyju.jpg', caption: 'Vistas de la comunidad' },
    { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/c2/Rio_cangrejo.JPG/960px-Rio_cangrejo.JPG', caption: 'Ríos de Atlántida' },
    { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Playa_Escondida_Tela_Honduras.jpg/960px-Playa_Escondida_Tela_Honduras.jpg', caption: 'Costa atlántica hondureña' },
    { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/93/Monta%C3%B1a_en_la_Ceiba_Honduras.jpg/960px-Monta%C3%B1a_en_la_Ceiba_Honduras.jpg', caption: 'Montañas cercanas' },
    { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b2/La_Ceiba%2C_Honduras.jpg/960px-La_Ceiba%2C_Honduras.jpg', caption: 'La Ceiba, la ciudad más cercana' }
  ]
};

/* ==========================================
   Archivo inactivo de contenido de Curiosidades
   San Juan Pueblo · San Petersburgo · Gatos
   ========================================== */

export const CURIOSIDADES_DATA = {
  spb: SPB_DATA,
  sanPetersburgo: {
    title: 'San Petersburgo',
    subtitle: 'La Venecia del Norte · Perla del Báltico',
    intro: 'Fundada por Pedro el Grande en 1703 sobre el río Neva, fue capital del Imperio Ruso durante más de 200 años. Sus canales, 342 puentes y noches blancas la hacen única en el mundo.',
    quickStats: [
      { icon: 'calendar-days', label: '1703', sub: 'Año de fundación' },
      { icon: 'users', label: '5.6M', sub: 'Habitantes' },
      { icon: 'ship', label: '342', sub: 'Puentes · 22 levadizos' },
      { icon: 'map-pin', label: '40+', sub: 'Islas conectadas' },
      { icon: 'landmark', label: '8000+', sub: 'Edificios históricos' }
    ],
    datos: [
      { icon: 'crown', titulo: 'Capital Imperial', texto: 'Fue capital del Imperio Ruso por más de 200 años (1712-1918) y conserva la majestuosidad de esa época en cada edificio.' },
      { icon: 'ship', titulo: 'El show de los puentes levadizos', texto: 'Entre la 1:30 y las 3 de la madrugada los puentes del Neva se abren al unísono para dejar pasar los barcos. El Puente del Palacio, junto al Hermitage, es la postal más famosa.' },
      { icon: 'sun', titulo: 'Noches blancas', texto: 'De finales de mayo a mediados de julio el sol apenas se oculta: ni siquiera a medianoche llega a oscurecer del todo.' },
      { icon: 'palette', titulo: 'Museo del Hermitage', texto: 'Uno de los museos más grandes del mundo, con más de 3 millones de obras. Se necesitarían 11 años para verlo todo.' },
      { icon: 'train', titulo: 'Metro más profundo del mundo', texto: 'La estación Admiralteyskaya está a 86 metros bajo tierra: 120 metros de escaleras mecánicas. Las estaciones son palacios subterráneos.' },
      { icon: 'snowflake', titulo: 'Inviernos extremos', texto: 'El termómetro puede bajar a -30°C y el río Neva se congela por completo. El hielo es tan grueso que se puede caminar sobre él.' },
      { icon: 'landmark', titulo: 'La ciudad de las revoluciones', texto: 'Aquí zarparon el crucero Aurora (1917) y se vivió el asedio más largo de la historia: 872 días durante la Segunda Guerra Mundial.' },
      { icon: 'mountain', titulo: 'Nevsky Prospekt', texto: 'La avenida principal mide 4.5 km y concentra palacios, iglesias y los mejores cafés de la ciudad.' }
    ],
    galeria: [
      { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/81/St._Petersburg_Bridge_during_White_Night.jpg/960px-St._Petersburg_Bridge_during_White_Night.jpg', caption: 'Puente levadizo en Noche Blanca' },
      { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cc/Church_of_the_Saviour_on_Spilled_Blood%2C_St_Petersburg%2C_Russia.jpg/960px-Church_of_the_Saviour_on_Spilled_Blood%2C_St_Petersburg%2C_Russia.jpg', caption: 'Iglesia del Salvador sobre la Sangre' },
      { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b1/Saint_Petersburg_Palace_Bridge%2C_St._Petersburg_%2837931957696%29.jpg/960px-Saint_Petersburg_Palace_Bridge%2C_St._Petersburg_%2837931957696%29.jpg', caption: 'Puente del Palacio' },
      { src: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/42/St_Petersburg_Neva_River002.JPG/960px-St_Petersburg_Neva_River002.JPG', caption: 'El río Neva' }
    ]
  },
  gatos: {
    title: 'Enciclopedia Gatuna 🐱',
    subtitle: 'Porque los michis son vida',
    intro: 'Cazadores silenciosos, maestros del sueño y del ronroneo. Estas son las supercapacidades de tu gato.',
    quickStats: [
      { icon: 'moon', label: '16h', sub: 'Duermen al día' },
      { icon: 'ear', label: '32', sub: 'Músculos por oreja' },
      { icon: 'eye', label: '6x', sub: 'Visión nocturna' },
      { icon: 'zap', label: '50 km/h', sub: 'Velocidad máxima' },
      { icon: 'tooth', label: '30', sub: 'Dientes' }
    ],
    datos: [
      { icon: 'moon', titulo: 'Duermen como troncos', texto: 'Los gatos pasan el 70% de su vida durmiendo. Un gato de 10 años ha estado despierto solo 3 años.' },
      { icon: 'music', titulo: 'Los maullidos son para ti', texto: 'Los gatos apenas maúllan entre ellos: lo hacen sobre todo para comunicarse con los humanos. Entre gatos usan lenguaje corporal, olfato y la cola.' },
      { icon: 'heart', titulo: 'El ronroneo cura', texto: 'El ronroneo vibra entre 25 y 150 Hz, una frecuencia que favorece la regeneración de tejidos y reduce el estrés. Se cree que también se autorregeneran.' },
      { icon: 'footprints', titulo: 'Sudan por las patas', texto: 'Tienen glándulas sudoríparas en las almohadillas. Además, esas patitas dejan un olor propio: marcan su territorio al rascar.' },
      { icon: 'eye', titulo: 'Ven en la oscuridad', texto: 'Necesitan 6 veces menos luz que los humanos. Una capa reflectante tras la retina (tapetum lucidum) hace brillar sus ojos en la noche.' },
      { icon: 'baby', titulo: 'Nacen con los ojos cerrados', texto: 'Los gatitos abren los ojos entre los 7 y 14 días. Hasta entonces dependen por completo de su madre, que los lame y protege.' },
      { icon: 'wind', titulo: 'Bigotes que “ven”', texto: 'Sus vibrisas (bigotes) detectan corrientes de aire y miden espacios. Son tan sensibles que pueden sentir el movimiento de una presa sin tocarla.' },
      { icon: 'smile', titulo: 'El parpadeo lento es un “te quiero”', texto: 'Cuando un gato te mira y parpadea despacio, es su forma de decirte que confía en ti. Parpadearle despacio de vuelta refuerza el vínculo.' },
      { icon: 'zap', titulo: 'Resortes con bigotes', texto: 'Pueden saltar hasta 6 veces su propia altura y alcanzar 50 km/h en distancias cortas. Su columna y sus patas son amortiguadores perfectos.' },
      { icon: 'crown', titulo: 'Fueron dioses en Egipto', texto: 'En el Antiguo Egipto matar a un gato era castigado con la muerte. La diosa Bastet tenía cabeza de gato y se les momificaba junto a sus dueños.' },
      { icon: 'footprints', titulo: 'Huella nasal única', texto: 'Como nuestras huellas dactilares, la nariz de cada gato tiene un dibujo único e irrepetible.' }
    ],
    // Diagrama de anatomía: partes del gato → dato relacionado (índice en `datos`)
    anatomia: [
      { x: 118, y: 56, icon: 'ear', label: 'Orejas', titulo: 'Orejas giratorias', texto: 'Cada oreja tiene 32 músculos y puede girar 180° de forma independiente para localizar sonidos con precisión milimétrica.' },
      { x: 74, y: 118, icon: 'eye', label: 'Ojos', titulo: 'Ojos que brillan', texto: 'Su visión nocturna es 6 veces mejor que la humana y una capa reflectante hace brillar sus ojos en la oscuridad.' },
      { x: 128, y: 146, icon: 'wind', label: 'Bigotes', titulo: 'Vibrisas sensoriales', texto: 'Los bigotes miden espacios y detectan corrientes de aire. Son tan sensibles que “ven” en la oscuridad sin tocar nada.' },
      { x: 260, y: 240, icon: 'heart', label: 'Ronroneo', titulo: 'Motor de sanación', texto: 'El ronroneo vibra entre 25-150 Hz: una frecuencia que favorece la curación de huesos y músculos.' },
      { x: 288, y: 300, icon: 'footprints', label: 'Patas', titulo: 'Patas que sudan', texto: 'Sudan por las almohadillas y las usan para marcar territorio. Sus garras se retraen en reposo.' },
      { x: 390, y: 96, icon: 'zap', label: 'Cola', titulo: 'La antena del gato', texto: 'La cola es su órgano de equilibrio y de emociones: erguida = feliz, moviéndose = alerta, hinchada = miedo.' }
    ],
    razas: [
      { nombre: 'Persa', origen: 'Irán', img: 'https://upload.wikimedia.org/wikipedia/commons/3/38/Shaded_silver_Persian_Cat_Missionhill_Cosmic_Rainstorm.jpg', dato: 'El gato de sofá por excelencia: regio, tranquilo y con un pelaje sedoso que pide caricias.' },
      { nombre: 'Siamés', origen: 'Tailandia', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f4/Siamese_cat%2C_chocolate_point.jpg/960px-Siamese_cat%2C_chocolate_point.jpg', dato: 'Ojos azul zafiro y muy charlatán: habla con todo el mundo en su idioma.' },
      { nombre: 'Maine Coon', origen: 'EE. UU.', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/%D0%9A%D0%BE%D1%82._%D0%9F%D0%BE%D1%80%D0%BE%D0%B4%D0%B0_-_%D0%9C%D0%B5%D0%B9%D0%BD-%D0%BA%D1%83%D0%BD._Cat._Breed_-_Maine_Coon.jpg/960px-%D0%9A%D0%BE%D1%82._%D0%9F%D0%BE%D1%80%D0%BE%D0%B4%D0%B0_-_%D0%9C%D0%B5%D0%B9%D0%BD-%D0%BA%D1%83%D0%BD._Cat._Breed_-_Maine_Coon.jpg', dato: 'El gigante gentil: puede superar los 10 kg y es la raza doméstica más grande.' },
      { nombre: 'Bengalí', origen: 'EE. UU.', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/c/cb/Bengal_Cat_Details_of_Face.jpeg/960px-Bengal_Cat_Details_of_Face.jpeg', dato: 'Un leopardo en miniatura: juguetón, atlético y fanático del agua.' },
      { nombre: 'Sphynx', origen: 'Canadá', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/4/4c/20170604_Sphynx_cat_7984.jpg/960px-20170604_Sphynx_cat_7984.jpg', dato: 'Sin pelo pero con mucho carácter; su piel se siente como un melocotón.' },
      { nombre: 'Ragdoll', origen: 'EE. UU.', img: 'https://upload.wikimedia.org/wikipedia/commons/7/71/Ragdoll_cat_Merlin_0733.jpg', dato: 'Se queda blandito en tus brazos como una muñeca de trapo: de ahí su nombre.' },
      { nombre: 'Azul Ruso', origen: 'Rusia', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ad/Russian_Blue_Cat_Looking_Up.jpg/960px-Russian_Blue_Cat_Looking_Up.jpg', dato: 'Pelaje gris azulado y ojos verdes: elegancia silenciosa en su estado puro.' },
      { nombre: 'Scottish Fold', origen: 'Escocia', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/b/b4/Scottish_Fold_cat_%28blue%29.jpg/960px-Scottish_Fold_cat_%28blue%29.jpg', dato: 'Sus orejas dobladas le dan una carita de búho imposible de resistir.' }
    ],
    famosos: [
      { nombre: 'Grumpy Cat', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e0/Grumpy_Cat_%2814512777426%29.jpg/960px-Grumpy_Cat_%2814512777426%29.jpg', dato: 'El gato más gruñón del mundo: su cara de enfado se volvió un meme global y ganó millones.' },
      { nombre: 'Lil Bub', img: 'https://upload.wikimedia.org/wikipedia/commons/b/b8/Lil-Bub-2013_%28cropped%29.jpg', dato: 'La gata más pequeña y adorable de internet: nació con deformidades y conquistó a millones.' },
      { nombre: 'Félicette', img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/1/14/F%C3%A9licette_et_Bigoudis.jpg/960px-F%C3%A9licette_et_Bigoudis.jpg', dato: 'La primera gata astronauta: viajó al espacio en 1963 y volvió sana y salva.' },
      { nombre: 'Alcalde Stubbs', img: 'https://upload.wikimedia.org/wikipedia/commons/e/ed/Mayor_Stubbs.jpg', dato: 'Fue alcalde honorario de Talkeetna, Alaska, durante 20 años. ¡Un gato con carrera política!' }
    ]
  }
};

/* ==========================================
   Archivo inactivo — contenido general (el que
   alimenta "Añadido recientemente" y la búsqueda)
   ========================================== */

export const CURIOSIDADES_EXTRA = [
  {
    id: 'piramides',
    cat: 'historia',
    title: 'Las pirámides no fueron construidas por esclavos',
    text: 'Fueron construidas por trabajadores asalariados y bien alimentados que vivían en aldeas cercanas con pan, cerveza y carne.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ac/Great_Pyramid_of_Giza_-_20080716a.jpg/960px-Great_Pyramid_of_Giza_-_20080716a.jpg',
    tags: ['historia', 'egipto', 'pirámides', 'antigüedad'],
    src: { name: 'Muy Interesante', url: 'https://muyinteresante.okdiario.com/historia/63209.html' }
  },
  {
    id: 'tortuga',
    cat: 'animales',
    title: 'Las tortugas pueden respirar por la cola',
    text: 'Las tortugas de agua dulce tienen órganos especiales en la cloaca que les permiten extraer oxígeno del agua mientras hibernan.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e5/Green_turtle_swimming_over_coral_reefs_in_Kona.jpg/960px-Green_turtle_swimming_over_coral_reefs_in_Kona.jpg',
    tags: ['animales', 'tortugas', 'mar', 'biología'],
    src: { name: 'Infobae', url: 'https://www.infobae.com/america/perrosygatos/2022/08/06/la-extrana-forma-de-respiracion-de-las-tortugas-en-invierno' }
  },
  {
    id: 'chocolate',
    cat: 'comida',
    title: 'El chocolate fue usado como moneda',
    text: 'Los aztecas usaban los granos de cacao como moneda: con 4 granos se compraba un conejo y con 100, un esclavo.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/f/f2/Chocolate.jpg/960px-Chocolate.jpg',
    tags: ['comida', 'chocolate', 'historia', 'cacao'],
    src: { name: 'Xataka Ciencia', url: 'https://xatakaciencia.com/sabias-que/cacao-el-alimento-de-los-dioses-de-linneo' }
  },
  {
    id: 'aurora',
    cat: 'ciencia',
    title: 'La aurora boreal suena como chasquidos',
    text: 'En el norte de Europa se han grabado chasquidos y crujidos asociados a las auroras, causados por la electricidad estática en el aire.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/d/d3/Aurora_borealis_over_Eielson_Air_Force_Base%2C_Alaska.jpg/960px-Aurora_borealis_over_Eielson_Air_Force_Base%2C_Alaska.jpg',
    tags: ['ciencia', 'aurora', 'naturaleza', 'física'],
    src: { name: 'BBC Mundo', url: 'https://www.bbc.com/mundo/noticias-36684686' }
  },
  {
    id: 'espacio',
    cat: 'datos',
    title: 'El espacio huele a carne asada y metal caliente',
    text: 'Los astronautas describen el olor del espacio como una mezcla de filete a la brasa, metal caliente y humo de soldadura.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/8/89/STS-116_spacewalk_1.jpg/960px-STS-116_spacewalk_1.jpg',
    tags: ['datos', 'espacio', 'astronautas', 'ciencia'],
    src: { name: 'OK Diario', url: 'https://okdiario.com/ciencia/astronautas-revelan-primera-vez-cual-desagradable-olor-del-espacio-exterior-13822933' }
  },
  {
    id: 'muralla',
    cat: 'historia',
    title: 'La Muralla China no es visible desde el espacio',
    text: 'Ni los astronautas ni los satélites pueden verla a simple vista desde la órbita: el mito viene de observadores con binoculares.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/2/23/The_Great_Wall_of_China_at_Jinshanling-edit.jpg/960px-The_Great_Wall_of_China_at_Jinshanling-edit.jpg',
    tags: ['historia', 'china', 'muralla', 'dato'],
    src: { name: 'Chequeado', url: 'https://chequeado.com/mitos-y-enganos/la-muralla-china-se-ve-desde-la-luna' }
  },
  {
    id: 'pulpo',
    cat: 'animales',
    title: 'Los pulpos tienen tres corazones',
    text: 'Dos corazones bombean sangre a las branquias y el tercero al resto del cuerpo. Cuando nadan, el corazón principal se detiene.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/9/9f/Octopus_vulgaris_2.jpg/960px-Octopus_vulgaris_2.jpg',
    tags: ['animales', 'pulpos', 'mar', 'biología'],
    src: { name: 'National Geographic', url: 'https://nationalgeographic.com.es/mundo-animal/pulpos-maestros-camuflaje_19681' }
  },
  {
    id: 'vainilla',
    cat: 'comida',
    title: 'La vainilla es el fruto de una orquídea',
    text: 'La vainilla proviene de una orquídea trepadora. Es la segunda especia más cara del mundo, solo detrás del azafrán.',
    img: 'https://upload.wikimedia.org/wikipedia/commons/thumb/e/e1/Vanilla_culture_in_Puerto_Rico_%281948%29_%2820381846168%29.jpg/960px-Vanilla_culture_in_Puerto_Rico_%281948%29_%2820381846168%29.jpg',
    tags: ['comida', 'vainilla', 'orquídea', 'dato']
  },
  {
    id: 'miel',
    cat: 'comida',
    title: 'La miel no caduca',
    text: 'Se han encontrado vasijas de miel comestibles en tumbas egipcias de hace más de 3.000 años: su baja humedad y su acidez frenan a las bacterias.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Honeycomb.jpg?width=960',
    tags: ['comida', 'miel', 'egipto', 'alimentos'],
    src: { name: 'BBC Mundo', url: 'https://www.bbc.com/mundo/noticias-40732588' }
  },
  {
    id: 'abejas',
    cat: 'animales',
    title: 'Las abejas se comunican bailando',
    text: 'Las abejas usan la "danza del meneo": dibujan ochos y menean el abdomen para indicar dónde está el néctar y a qué distancia.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Bees_Collecting_Pollen_2004-08-14.jpg?width=960',
    tags: ['animales', 'abejas', 'biología', 'naturaleza'],
    src: { name: 'National Geographic', url: 'https://nationalgeographic.com.es/naturaleza/curiosa-comunicacion-abejas_15537' }
  },
  {
    id: 'banano',
    cat: 'comida',
    title: 'El plátano no es un árbol',
    text: 'El plátano crece en una planta herbácea gigante del género Musa: su "tronco" está formado por hojas superpuestas.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Bananas.jpg?width=960',
    tags: ['comida', 'plátano', 'plantas', 'dato'],
    src: { name: 'Wikipedia', url: 'https://es.wikipedia.org/wiki/Musa_%C3%97_paradisiaca' }
  },
  {
    id: 'cleopatra',
    cat: 'historia',
    title: 'Cleopatra vivió más cerca del iPhone que de las pirámides',
    text: 'Unos 2.500 años separan la Gran Pirámide de Cleopatra, y solo 2.050 separan a Cleopatra del primer iPhone.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Kleopatra-VII.-Altes-Museum-Berlin1.jpg?width=960',
    tags: ['historia', 'egipto', 'cleopatra', 'dato'],
    src: { name: 'El Imparcial', url: 'https://elimparcial.com/locurioso/2024/10/02/sabias-que-cleopatra-esta-mas-cerca-del-iphone-que-de-las-piramides' }
  },
  {
    id: 'jirafas',
    cat: 'animales',
    title: 'Las jirafas apenas duermen',
    text: 'Las jirafas duermen solo entre 30 y 40 minutos al día, en microsiestas de pocos minutos y muchas veces de pie.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Giraffe08%20-%20melbourne%20zoo.jpg?width=960',
    tags: ['animales', 'jirafas', 'sueño', 'dato'],
    src: { name: 'ExpertoAnimal', url: 'https://expertoanimal.elperiodico.com/curiosidades-de-las-jirafas-21895.html' }
  },
  {
    id: 'arpanet',
    cat: 'datos',
    title: 'El primer mensaje de internet fue "LO"',
    text: 'El 29 de octubre de 1969, el primer mensaje de ARPANET iba a ser "login", pero la red se cayó y solo llegaron las letras "LO".',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Arpanet_1974.svg?width=960',
    tags: ['datos', 'internet', 'historia', 'tecnología'],
    src: { name: 'NIC Argentina', url: 'https://nic.ar/es/enterate/novedades/arpanet-el-origen-de-internet' }
  },
  {
    id: 'venus',
    cat: 'ciencia',
    title: 'En Venus un día dura más que un año',
    text: 'Venus tarda 243 días terrestres en girar sobre sí misma, pero solo 225 en dar la vuelta al Sol.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Venus-real%20color.jpg?width=960',
    tags: ['ciencia', 'venus', 'planetas', 'espacio'],
    src: { name: 'NASA Space Place', url: 'https://spaceplace.nasa.gov/all-about-venus/sp' }
  },
  {
    id: 'sol',
    cat: 'ciencia',
    title: 'La luz del Sol tarda 8 minutos en llegarte',
    text: 'La luz del Sol viaja 150 millones de kilómetros a 300.000 km/s, así que tarda unos 8 minutos en llegar a la Tierra.',
    img: 'https://en.wikipedia.org/wiki/Special:FilePath/Sun%20white.jpg?width=960',
    tags: ['ciencia', 'sol', 'luz', 'espacio'],
    src: { name: 'NASA Ciencia', url: 'https://ciencia.nasa.gov/que-es-el-sol/' }
  },
  {
    id: 'bebes',
    cat: 'datos',
    title: 'Los bebés nacen con unos 300 huesos',
    text: 'Al crecer, muchos huesos se fusionan: los bebés nacen con unos 300 y en la edad adulta solo quedan 206.',
    img: 'https://commons.wikimedia.org/wiki/Special:FilePath/Newborn_baby.jpg?width=960',
    tags: ['datos', 'bebés', 'cuerpo', 'biología'],
    src: { name: 'La Sexta', url: 'https://www.lasexta.com/tecnologia-tecnoxplora/curiosidades/por-que-los-bebes-nacen-con-mas-huesos-que-los-adultos_20220920572a0b81515ea60001b5b2bb.html' }
  }
];

// Helper: Check if a URL is a video
export function isVideo(src) {
  return /\.(mp4|webm|mov)(\?.*)?$/i.test(src || '');
}

// Helper: Build media items array from folder
export function buildMediaItems(srcs, folderName) {
  return srcs.map((src, i) => ({
    type: isVideo(src) ? 'video' : 'image',
    src,
    caption: `${folderName} - ${i + 1}`
  }));
}

// Helper: Cloudinary image URL resized for grids and heroes (no-op for other hosts).
// Replaces any transform already in the URL, so full-size originals (often 4000px+)
// are never downloaded just to show a thumbnail.
export function cloudinaryThumb(src, width = 800) {
  if (!src || !src.includes('res.cloudinary.com') || !src.includes('/image/upload/')) return src || '';
  return src.replace(/\/image\/upload\/(?:(?!v\d+\/)[^/]+\/)*/, `/image/upload/c_limit,w_${width},q_auto,f_auto/`);
}

// Helper: Get Cloudinary video poster (el ancho importa: en un móvil no
// hace falta un fotograma de 800 px para una celda de 160).
export function getVideoPoster(src, width = 800) {
  if (!src) return '';
  if (src.includes('res.cloudinary.com') && src.includes('/video/upload/')) {
    return src.replace(/\/video\/upload\/(?:(?!v\d+\/)[^/]+\/)*/, `/video/upload/so_auto,c_limit,w_${width},f_jpg,q_auto/`).replace(/\.(mp4|webm|mov)(\?.*)?$/i, '.jpg');
  }
  return '';
}

/**
 * Miniatura de cualquier recurso al ancho pedido: las fotos se reescalan y
 * los vídeos usan un fotograma. Acepta también un póster ya generado
 * (…/video/upload/…w_800…) y le cambia el ancho.
 */
export function mediaThumb(src, width = 800) {
  // `mediaUrl` firma los recursos de Supabase Storage y deja intacto todo lo
  // demás (Cloudinary, enlaces): el resto de la función sigue igual.
  const base = mediaUrl(src);
  if (!base) return '';
  if (isVideo(base)) return getVideoPoster(base, width);
  if (base.includes('/video/upload/')) return base.replace(/w_\d+/, `w_${width}`);
  return cloudinaryThumb(base, width);
}

/** srcset de Cloudinary (320w, 640w…). Cadena vacía si no aplica. */
export function mediaSrcset(src, widths = [320, 640, 960]) {
  const base = String(mediaUrl(src) || '');
  if (!base.includes('res.cloudinary.com')) return '';
  const urls = widths.map(w => mediaThumb(base, w)).filter(Boolean);
  if (urls.length < 2 || urls[0] === urls[urls.length - 1]) return '';
  return urls.map((url, i) => `${url} ${widths[i]}w`).join(', ');
}
