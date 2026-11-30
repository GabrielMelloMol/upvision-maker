import { Award, Bot, Container, Gift, Stamp as StampIcon, Calculator as CalcIcon, Cookie, Cylinder, KeyRound, Layers, House, ImageUp, Package, Palette, Printer, Settings, ShoppingBag, Users, Building2, ClipboardList, FileText, LayoutDashboard, LineChart, Receipt, QrCode as QrIcon, Scissors, Split, Puzzle, MailOpen, SquareSplitHorizontal, Brush, BookOpenText } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { Crop, PenTool, ShieldCheck, Boxes, Braces, FolderOpen, ChartNoAxesColumn, Globe, Grid3x3, LayoutGrid, Shapes, Sparkle, Sun, Tag, Sticker, Wallet, Feather, Ruler } from "lucide-react";
import { lazy, type ReactNode } from "react";
import Home from "./pages/Home";

// Cada página vira um chunk próprio: a abertura do app não carrega OpenSCAD, MediaPipe etc.
const Create = lazy(() => import("./pages/Create"));
const Calculator = lazy(() => import("./pages/Calculator"));
const PricingHow = lazy(() => import("./pages/PricingHow"));
const Products = lazy(() => import("./pages/Products"));
const Customers = lazy(() => import("./pages/Customers"));
const Orders = lazy(() => import("./pages/Orders"));
const Quotes = lazy(() => import("./pages/Quotes"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Finance = lazy(() => import("./pages/Finance"));
const Costs = lazy(() => import("./pages/Costs"));
const Company = lazy(() => import("./pages/Company"));
const Filaments = lazy(() => import("./pages/Filaments"));
const Materials = lazy(() => import("./pages/Materials"));
const Preferences = lazy(() => import("./pages/Preferences"));
const Printers = lazy(() => import("./pages/Printers"));
const DesignCatalog = lazy(() => import("./pages/DesignCatalog"));
const AskAI = lazy(() => import("./tools/AskAI"));
const CookieCutter = lazy(() => import("./tools/CookieCutter"));
const Extrude = lazy(() => import("./tools/Extrude"));
const Keychain = lazy(() => import("./tools/Keychain"));
const Medal = lazy(() => import("./tools/Medal"));
const Stamp = lazy(() => import("./tools/Stamp"));
const Thermoform = lazy(() => import("./tools/Thermoform"));
const ThermoWare = lazy(() => import("./tools/ThermoWare"));
const Invite = lazy(() => import("./tools/Invite"));
const ImageToSvg = lazy(() => import("./tools/ImageToSvg"));
const QrCode = lazy(() => import("./tools/QrCode"));
const Models = lazy(() => import("./tools/Models"));
const SpoolLabels = lazy(() => import("./tools/SpoolLabels"));
const Protect = lazy(() => import("./tools/Protect"));
const Lithophane = lazy(() => import("./tools/Lithophane"));
const ColorSplit = lazy(() => import("./tools/ColorSplit"));
const OwnDecal = lazy(() => import("./tools/OwnDecal"));
const PartialCut = lazy(() => import("./tools/PartialCut"));
const Mold = lazy(() => import("./tools/Mold"));
const BedCut = lazy(() => import("./tools/BedCut"));
const PenPlot = lazy(() => import("./tools/PenPlot"));
const Texturize = lazy(() => import("./tools/Texturize"));
const Lighten = lazy(() => import("./tools/Lighten"));
const TestKit = lazy(() => import("./tools/TestKit"));
const ModelSearch = lazy(() => import("./tools/ModelSearch"));
const ScadCustomizer = lazy(() => import("./tools/ScadCustomizer"));
const MyProjects = lazy(() => import("./tools/projects/MyProjects"));
const PixelArt = lazy(() => import("./tools/PixelArt"));
const Organizers = lazy(() => import("./tools/Organizers"));
const Mosaic = lazy(() => import("./tools/Mosaic"));

export type Go = (pageId: string) => void;

/** Seções da barra lateral (#139): poucas portas de entrada; as telas de cada uma aparecem só quando ela está aberta. */
export type SectionId = "home" | "create" | "sell" | "stock" | "results" | "settings";
export type SectionDef = { id: SectionId; label: string; icon: LucideIcon; /** tela que abre ao clicar na seção */ landing: string };
export const SECTIONS: SectionDef[] = [
  { id: "home", label: "Início", icon: House, landing: "home" },
  { id: "create", label: "Criar", icon: Sparkle, landing: "create" },
  { id: "sell", label: "Vender", icon: Wallet, landing: "orders" },
  { id: "stock", label: "Estoque", icon: Boxes, landing: "filaments" },
  { id: "results", label: "Resultados", icon: ChartNoAxesColumn, landing: "dashboard" },
  { id: "settings", label: "Ajustes", icon: Settings, landing: "preferences" },
];
export type PageDef = {
  id: string;
  label: string;
  group: "" | "Ferramentas" | "Gestão" | "Preferências";
  section: SectionId;
  icon: LucideIcon;
  /** Frase curta do card na tela inicial. */
  blurb?: string;
  /** Só aparece no `npm run dev` / `tauri dev` (página interna de manutenção). */
  devOnly?: boolean;
  render: (go: Go) => ReactNode;
};

const ALL: PageDef[] = [
  { id: "home", section: "home", label: "Início", group: "", icon: House, render: (go) => <Home go={go} /> },
  { id: "create", section: "create", label: "Criar", group: "", icon: Sparkle, render: (go) => <Create go={go} /> },
  { id: "projects", section: "create", label: "Meus projetos", group: "", icon: FolderOpen, blurb: "Tudo o que você criou, para abrir ou fazer de novo.", render: (go) => <MyProjects go={go} /> },
  { id: "svg", section: "create", label: "Imagem em SVG", group: "Ferramentas", icon: ImageUp, blurb: "Vetoriza logo ou desenho em 1 a 4 cores, em mm: para logo e arte.", render: (go) => <ImageToSvg go={go} /> },
  { id: "cutter", section: "create", label: "Cortador de biscoito", group: "Ferramentas", icon: Cookie, blurb: "Lâmina + carimbo a partir do desenho.", render: () => <CookieCutter /> },
  { id: "keychain", section: "create", label: "Chaveiros", group: "Ferramentas", icon: KeyRound, blurb: "Nome + logo em 2 cores, também em lote.", render: () => <Keychain /> },
  { id: "medal", section: "create", label: "Medalhas", group: "Ferramentas", icon: Award, blurb: "Formato, texto, imagem e alça para fita.", render: () => <Medal /> },
  { id: "stamp", section: "create", label: "Carimbo seco", group: "Ferramentas", icon: StampIcon, blurb: "Duas placas que gravam o desenho em relevo no papel, sem tinta.", render: () => <Stamp /> },
  { id: "invite", section: "create", label: "Convite envelope", group: "Ferramentas", icon: MailOpen, blurb: "Renda vazada sobre tule, abas de envelope, borboleta em relevo e cartão transparente.", render: () => <Invite /> },
  { id: "thermoform", section: "create", label: "Caixinha termoformada", group: "Ferramentas", icon: Gift, blurb: "Tela de PLA em malha prensada a quente num molde: caixinha de presente.", render: () => <Thermoform /> },
  { id: "thermoware", section: "create", label: "Pote, cesto e pulseira termoformados", group: "Ferramentas", icon: Container, blurb: "Disco ou tira de PLA formados a quente num molde macho ou fêmea de PETG.", render: () => <ThermoWare /> },
  { id: "plotter", section: "create", label: "Desenhar com caneta", group: "Ferramentas", icon: PenTool, blurb: "A impressora desenha com caneta: desenho, imagem ou texto viram G-code.", render: () => <PenPlot /> },
  { id: "extrude", section: "create", label: "Imagem em relevo 3D", group: "Ferramentas", icon: Layers, blurb: "Seu desenho (SVG) vira uma peça 3D, com base opcional.", render: () => <Extrude /> },
  { id: "qr", section: "create", label: "QR Code e Pix", group: "Ferramentas", icon: QrIcon, blurb: "Pix com valor, link ou Wi-Fi; SVG e 3MF em 2 cores.", render: () => <QrCode /> },
  { id: "models", section: "create", label: "Modelos prontos", group: "Ferramentas", icon: Shapes, blurb: "Placa Pix, topo de bolo, carimbo, troféu, chaveiro NFC…", render: () => <Models /> },
  { id: "spools", section: "stock", label: "Etiquetas de rolo", group: "Ferramentas", icon: Tag, blurb: "QR por rolo: baixa de gramas lendo a etiqueta.", render: () => <SpoolLabels /> },
  { id: "lithophane", section: "create", label: "Litofania", group: "Ferramentas", icon: Sun, blurb: "Foto que acende com a luz: litofania, relevo de uma cor, quadro por camadas e shadowbox.", render: () => <Lithophane /> },
  { id: "pixel", section: "create", label: "Pixel art", group: "Ferramentas", icon: Grid3x3, blurb: "Imagem em pixels nas cores dos filamentos: mosaico, quebra-cabeça ou ímã.", render: () => <PixelArt /> },
  { id: "organizers", section: "create", label: "Organizadores", group: "Ferramentas", icon: LayoutGrid, blurb: "Organize uma gaveta: pela medida dela, pela foto das ferramentas ou com caixinhas avulsas.", render: () => <Organizers /> },
  { id: "mosaic", section: "create", label: "Mosaico", group: "Ferramentas", icon: Puzzle, blurb: "Tabuleiro, peças e pote para montar desenhos, com cartões de inspiração.", render: () => <Mosaic /> },
  { id: "protect", section: "create", label: "Certificado de autoria", group: "Ferramentas", icon: ShieldCheck, blurb: "Certificado em PDF com hash e QR; confere o arquivo offline.", render: () => <Protect /> },
  { id: "colorsplit", section: "create", label: "Separar as cores de um arquivo", group: "Ferramentas", icon: Split, blurb: "3MF colorido vira uma peça por cor.", render: () => <ColorSplit /> },
  { id: "owndecal", section: "create", label: "Nome ou logo na peça", group: "Ferramentas", icon: Sticker, blurb: "Nome ou logo em qualquer superfície, curva ou plana.", render: () => <OwnDecal /> },
  { id: "partialcut", section: "create", label: "Cortar um pedaço com encaixe", group: "Ferramentas", icon: Crop, blurb: "Corta só um pedaço do STL ou 3MF, dentro de uma caixa, com pino de encaixe.", render: () => <PartialCut /> },
  { id: "mold", section: "create", label: "Molde a partir de STL", group: "Ferramentas", icon: SquareSplitHorizontal, blurb: "Seu STL vira um molde de duas metades, com pinos, canal de vazamento e respiros.", render: () => <Mold /> },
  { id: "bedcut", section: "create", label: "Dividir peça grande", group: "Ferramentas", icon: Scissors, blurb: "STL grande vira pedaços com encaixe, numerados.", render: () => <BedCut /> },
  { id: "texturize", section: "create", label: "Textura na peça", group: "Ferramentas", icon: Brush, blurb: "Carbono, couro, madeira e mais no seu STL.", render: () => <Texturize /> },
  { id: "lighten", section: "create", label: "Deixar a peça mais leve", group: "Ferramentas", icon: Feather, blurb: "Troca o miolo do STL ou 3MF por giroide, voronoi ou treliça e compara as 3; também faz bloco de treliça.", render: () => <Lighten /> },
  { id: "scad", section: "create", label: "Modelo do OpenSCAD (avançado)", group: "Ferramentas", icon: Braces, blurb: "Arquivo .scad do Customizer vira formulário e 3MF.", render: () => <ScadCustomizer /> },
  { id: "search3d", section: "create", label: "Buscar modelos na internet", group: "Ferramentas", icon: Globe, blurb: "Printables, MakerWorld, Thingiverse, Cults3D e Thangs; licenças.", render: (go) => <ModelSearch go={go} /> },
  { id: "ai", section: "create", label: "Pedir à IA", group: "Ferramentas", icon: Bot, blurb: "Descreva a peça e o Claude modela (pago por uso).", render: (go) => <AskAI go={go} /> },
  { id: "dashboard", section: "results", label: "Painel", group: "Gestão", icon: LayoutDashboard, blurb: "Prazos, estoque acabando e resultado do mês.", render: (go) => <Dashboard go={go} /> },
  { id: "orders", section: "sell", label: "Pedidos", group: "Gestão", icon: ClipboardList, blurb: "Quadro por status, prazos e baixa de estoque.", render: () => <Orders /> },
  { id: "quotes", section: "sell", label: "Orçamentos", group: "Gestão", icon: FileText, blurb: "PDF com QR Pix, consignação e catálogo.", render: (go) => <Quotes go={go} /> },
  { id: "finance", section: "results", label: "Financeiro", group: "Gestão", icon: LineChart, blurb: "Receita, lucro, R$/hora e gráficos.", render: (go) => <Finance go={go} /> },
  { id: "costs", section: "results", label: "Custos operacionais", group: "Gestão", icon: Receipt, blurb: "Aluguel, impostos, parcelas…", render: () => <Costs /> },
  { id: "calculator", section: "sell", label: "Calculadora", group: "Gestão", icon: CalcIcon, blurb: "Custo e preço por canal de venda.", render: (go) => <Calculator go={go} /> },
  { id: "pricing", section: "sell", label: "Como calculamos o preço", group: "Gestão", icon: BookOpenText, blurb: "A conta de cada componente do custo e do preço, com um exemplo.", render: (go) => <PricingHow go={go} /> },
  { id: "customers", section: "sell", label: "Clientes", group: "Gestão", icon: Users, blurb: "Contatos, endereço e desconto padrão.", render: () => <Customers /> },
  { id: "products", section: "sell", label: "Produtos", group: "Gestão", icon: ShoppingBag, blurb: "Composição, fotos, kits e estoque pronto.", render: () => <Products /> },
  { id: "filaments", section: "stock", label: "Filamentos", group: "Gestão", icon: Cylinder, blurb: "Estoque, mínimo e custo médio.", render: () => <Filaments /> },
  { id: "materials", section: "stock", label: "Materiais extras", group: "Gestão", icon: Package, blurb: "Embalagens, argolas, ímãs…", render: () => <Materials /> },
  { id: "printers", section: "stock", label: "Impressoras", group: "Gestão", icon: Printer, blurb: "Potência para o custo de energia.", render: () => <Printers /> },
  { id: "company", section: "settings", label: "Dados da empresa", group: "Preferências", icon: Building2, render: () => <Company /> },
  { id: "preferences", section: "settings", label: "Preferências", group: "Preferências", icon: Settings, render: () => <Preferences /> },
  { id: "testkit", section: "settings", label: "Kit de testes", group: "Preferências", icon: Ruler, blurb: "Peças pequenas para imprimir uma vez e validar as folgas de tudo.", render: () => <TestKit /> },
  { id: "design", section: "settings", label: "Design (interno)", group: "Preferências", icon: Palette, devOnly: true, render: () => <DesignCatalog /> },
];

export const PAGES = ALL.filter((p) => !p.devOnly || import.meta.env.DEV);

/**
 * Telas que viraram parte de outra: o id antigo continua valendo em atalhos, "Veja também", Meus projetos, rascunhos
 * salvos por ferramenta e testes, e leva à tela nova já na aba certa (o App lê este mapa ao navegar).
 */
export type PageRedirect = { to: string; /** o que a tela nova lê ao abrir */ intent?: unknown; /** o nome que a pessoa conhecia */ label: string };
export const PAGE_REDIRECTS: Record<string, PageRedirect> = {
  drawer: { to: "organizers", intent: { tab: "drawer" }, label: "Organizador de gaveta" },
  toolfit: { to: "organizers", intent: { tab: "photo" }, label: "Organizador pela foto" },
};
/** A tela para um id, mesmo antigo (para listas que guardam o id da ferramenta, como Meus projetos). */
export const pageFor = (id: string) => PAGES.find((p) => p.id === id) ?? (PAGE_REDIRECTS[id] ? PAGES.find((p) => p.id === PAGE_REDIRECTS[id].to) : undefined);
