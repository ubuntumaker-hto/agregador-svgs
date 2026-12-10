// =====================================================
// Agregador de SVGs - NuRIA
// Versão 4.2.0 - formatos adicionais e padrões de uso
//
// Base v4:
// - NÃO incorpora um <svg> dentro de outro <svg>.
// - Cada arquivo é achatado em grupos <g> comuns.
// - O viewBox original é convertido para uma matriz de transformação.
// - As cores de stroke (vermelho/azul) são preservadas explicitamente.
// - Cada peça recebe ID e rótulo próprios no Inkscape.
//
// Novidades v4.1:
// - versão visível discretamente no rodapé;
// - padrão B5 + paisagem + rotação permitida;
// - formatos A2, A3, A4, A5 e B5.
// =====================================================

const VERSAO_APLICACAO = "4.2.0";

const FORMATOS_FOLHA = {
    // Dimensões-base em retrato (mm). A orientação paisagem troca os eixos.
    // A2 e A5 seguem os tamanhos comerciais solicitados para chapas de corte a laser.
    A2: { largura: 420, altura: 600 },
    A3: { largura: 297, altura: 420 },
    A4: { largura: 210, altura: 297 },
    A5: { largura: 150, altura: 210 },
    B5: { largura: 176, altura: 250 }
};

// =====================================================
// DOM
// =====================================================

const inputPasta = document.getElementById("pastaSvg");
const inputArquivos = document.getElementById("arquivosSvg");
const formatoFolha = document.getElementById("formatoFolha");
const orientacaoFolha = document.getElementById("orientacaoFolha");
const margemFolha = document.getElementById("margemFolha");
const espacamentoPecas = document.getElementById("espacamentoPecas");
const permitirRotacao = document.getElementById("permitirRotacao");
const exibirNomes = document.getElementById("exibirNomes");
const gerarPranchas = document.getElementById("gerarPranchas");
const baixarPrancha = document.getElementById("baixarPrancha");
const baixarTodas = document.getElementById("baixarTodas");
const pranchaAnterior = document.getElementById("pranchaAnterior");
const proximaPrancha = document.getElementById("proximaPrancha");
const previewFolha = document.getElementById("previewFolha");
const indicadorPrancha = document.getElementById("indicadorPrancha");
const resumoPranchas = document.getElementById("resumoPranchas");
const detalhesPrancha = document.getElementById("detalhesPrancha");
const mensagem = document.getElementById("mensagem");
const statusAplicacao = document.getElementById("statusAplicacao");
const quantidadeArquivos = document.getElementById("quantidadeArquivos");
const areaTotalPecas = document.getElementById("areaTotalPecas");
const listaArquivos = document.getElementById("listaArquivos");
const exemploNomeArquivo = document.getElementById("exemploNomeArquivo");
const selecionarTodos = document.getElementById("selecionarTodos");
const desmarcarTodos = document.getElementById("desmarcarTodos");
const versaoAplicacao = document.getElementById("versaoAplicacao");

// =====================================================
// ESTADO
// =====================================================

let itensSvg = [];
let arquivosInvalidos = [];
let pranchas = [];
let indicePrancha = 0;
let leituraEmAndamento = false;

// =====================================================
// STATUS / MENSAGENS
// =====================================================

function definirStatus(texto, tipo = "ok") {
    statusAplicacao.textContent = texto;
    statusAplicacao.classList.remove("ok", "erro");
    if (tipo) statusAplicacao.classList.add(tipo);
}

function definirMensagem(texto, erro = false) {
    mensagem.textContent = texto;
    mensagem.style.color = erro ? "#a22" : "#666";
}

function limparSaida() {
    pranchas = [];
    indicePrancha = 0;

    baixarPrancha.disabled = true;
    baixarTodas.disabled = true;
    pranchaAnterior.disabled = true;
    proximaPrancha.disabled = true;

    indicadorPrancha.textContent = "Prancha —";
    resumoPranchas.textContent = "Nenhuma prancha gerada.";
    detalhesPrancha.textContent = "—";

    previewFolha.className = "preview-folha vazio";
    previewFolha.removeAttribute("style");
    previewFolha.innerHTML = `
        <div class="preview-vazio">
            <strong>Nenhuma prancha gerada</strong>
            <span>Selecione uma pasta com SVGs e clique em “Gerar pranchas”.</span>
        </div>
    `;
}

// =====================================================
// UNIDADES SVG
// =====================================================

const MM_POR_PX = 25.4 / 96;

function parseNumeroComUnidade(valor) {
    if (valor === null || valor === undefined) return null;

    const texto = String(valor).trim();
    if (!texto || texto.endsWith("%")) return null;

    const match = texto.match(/^([-+]?\d*\.?\d+(?:[eE][-+]?\d+)?)\s*(mm|cm|in|pt|pc|px)?$/i);
    if (!match) return null;

    const numero = Number(match[1]);
    if (!Number.isFinite(numero) || numero <= 0) return null;

    return {
        numero,
        unidade: (match[2] || "px").toLowerCase()
    };
}

function comprimentoParaMm(valor) {
    const parsed = parseNumeroComUnidade(valor);
    if (!parsed) return null;

    const { numero, unidade } = parsed;

    switch (unidade) {
        case "mm": return numero;
        case "cm": return numero * 10;
        case "in": return numero * 25.4;
        case "pt": return numero * 25.4 / 72;
        case "pc": return numero * 25.4 / 6;
        case "px": return numero * MM_POR_PX;
        default: return null;
    }
}

function comprimentoParaPx(valor) {
    const parsed = parseNumeroComUnidade(valor);
    if (!parsed) return null;

    const { numero, unidade } = parsed;

    switch (unidade) {
        case "px": return numero;
        case "mm": return numero / MM_POR_PX;
        case "cm": return numero * 10 / MM_POR_PX;
        case "in": return numero * 96;
        case "pt": return numero * 96 / 72;
        case "pc": return numero * 16;
        default: return null;
    }
}

function parseViewBox(svg) {
    const texto = svg.getAttribute("viewBox");
    if (!texto) return null;

    const valores = texto.trim().split(/[\s,]+/).map(Number);

    if (
        valores.length !== 4 ||
        valores.some(v => !Number.isFinite(v)) ||
        valores[2] <= 0 ||
        valores[3] <= 0
    ) {
        return null;
    }

    return {
        x: valores[0],
        y: valores[1],
        largura: valores[2],
        altura: valores[3]
    };
}

// =====================================================
// SANITIZAÇÃO / IDs / CORES
// =====================================================

function sanitizarDocumentoSvg(doc) {
    doc.querySelectorAll("script,foreignObject,iframe,object,embed")
        .forEach(el => el.remove());

    doc.querySelectorAll("*").forEach(el => {
        for (const attr of Array.from(el.attributes)) {
            const nome = attr.name.toLowerCase();
            const valor = String(attr.value || "").trim().toLowerCase();

            if (nome.startsWith("on")) {
                el.removeAttribute(attr.name);
                continue;
            }

            if (
                (nome === "href" || nome === "xlink:href") &&
                valor.startsWith("javascript:")
            ) {
                el.removeAttribute(attr.name);
            }
        }
    });
}

function escaparRegex(texto) {
    return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function prefixarIds(root, prefixo) {
    const mapa = new Map();
    const elementos = [];

    if (root.id) elementos.push(root);
    root.querySelectorAll("[id]").forEach(el => elementos.push(el));

    elementos.forEach(el => {
        const antigo = el.id;
        if (!antigo || mapa.has(antigo)) return;

        const novo = `${prefixo}${antigo}`;
        mapa.set(antigo, novo);
        el.id = novo;
    });

    if (!mapa.size) return;

    root.querySelectorAll("*").forEach(el => {
        for (const attr of Array.from(el.attributes)) {
            let valor = attr.value;
            let alterado = false;

            for (const [antigo, novo] of mapa.entries()) {
                const urlAntiga = `url(#${antigo})`;
                const urlNova = `url(#${novo})`;

                if (valor.includes(urlAntiga)) {
                    valor = valor.split(urlAntiga).join(urlNova);
                    alterado = true;
                }

                if (
                    (attr.name === "href" || attr.name === "xlink:href") &&
                    valor === `#${antigo}`
                ) {
                    valor = `#${novo}`;
                    alterado = true;
                }
            }

            if (alterado) el.setAttribute(attr.name, valor);
        }
    });

    root.querySelectorAll("style").forEach(style => {
        let css = style.textContent || "";

        for (const [antigo, novo] of mapa.entries()) {
            css = css.split(`url(#${antigo})`).join(`url(#${novo})`);
            const re = new RegExp(`#${escaparRegex(antigo)}(?![A-Za-z0-9_-])`, "g");
            css = css.replace(re, `#${novo}`);
        }

        style.textContent = css;
    });
}

function corCanonica(valor) {
    if (valor === null || valor === undefined) return valor;

    const v = String(valor).trim();
    const low = v.toLowerCase();

    if (low === "red") return "#FF0000";
    if (low === "blue") return "#0000FF";
    if (low === "black") return "#000000";
    if (low === "white") return "#FFFFFF";

    if (/^#f00$/i.test(v)) return "#FF0000";
    if (/^#00f$/i.test(v)) return "#0000FF";
    if (/^#000$/i.test(v)) return "#000000";
    if (/^#fff$/i.test(v)) return "#FFFFFF";

    const hex = v.match(/^#([0-9a-f]{6})$/i);
    if (hex) return `#${hex[1].toUpperCase()}`;

    const rgb = low.match(/^rgb\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)\s*\)$/);
    if (rgb) {
        const nums = rgb.slice(1).map(n => Math.max(0, Math.min(255, Number(n))));
        return `#${nums.map(n => n.toString(16).padStart(2, "0")).join("").toUpperCase()}`;
    }

    return v;
}

function normalizarCores(root) {
    const alvos = [root, ...root.querySelectorAll("*")];

    for (const el of alvos) {
        for (const prop of ["stroke", "fill", "color"]) {
            if (el.hasAttribute(prop)) {
                el.setAttribute(prop, corCanonica(el.getAttribute(prop)));
            }
        }

        if (el.hasAttribute("style")) {
            const estilo = el.getAttribute("style");
            const declaracoes = estilo.split(";").map(parte => {
                const pos = parte.indexOf(":");
                if (pos < 0) return parte;

                const nome = parte.slice(0, pos).trim();
                let valor = parte.slice(pos + 1).trim();

                if (["stroke", "fill", "color"].includes(nome.toLowerCase())) {
                    valor = corCanonica(valor);
                }

                return `${nome}:${valor}`;
            });

            el.setAttribute("style", declaracoes.join(";"));
        }
    }
}

const ATRIBUTOS_RAIZ_HERDAVEIS = [
    "fill",
    "fill-opacity",
    "fill-rule",
    "stroke",
    "stroke-opacity",
    "stroke-width",
    "stroke-linecap",
    "stroke-linejoin",
    "stroke-miterlimit",
    "stroke-dasharray",
    "stroke-dashoffset",
    "opacity",
    "color",
    "font-family",
    "font-size",
    "font-weight",
    "text-anchor",
    "dominant-baseline",
    "style"
];

function atributosHerdaveisDaRaiz(svg) {
    const attrs = {};
    for (const nome of ATRIBUTOS_RAIZ_HERDAVEIS) {
        if (svg.hasAttribute(nome)) attrs[nome] = svg.getAttribute(nome);
    }
    return attrs;
}

function serializarFilhosSvg(svg) {
    const serializer = new XMLSerializer();
    return Array.from(svg.childNodes)
        .map(no => serializer.serializeToString(no))
        .join("\n");
}

// =====================================================
// LEITURA DE UM SVG
// =====================================================

function analisarSvg(texto, arquivo, indice) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(texto, "image/svg+xml");

    if (doc.querySelector("parsererror")) {
        throw new Error("SVG inválido");
    }

    const svg = doc.documentElement;

    if (!svg || svg.tagName.toLowerCase() !== "svg") {
        throw new Error("Elemento raiz <svg> não encontrado");
    }

    sanitizarDocumentoSvg(doc);

    let viewBox = parseViewBox(svg);
    const widthAttr = svg.getAttribute("width");
    const heightAttr = svg.getAttribute("height");

    let larguraMm = comprimentoParaMm(widthAttr);
    let alturaMm = comprimentoParaMm(heightAttr);
    let medidaInferida = false;

    if (!viewBox) {
        const larguraPx = comprimentoParaPx(widthAttr);
        const alturaPx = comprimentoParaPx(heightAttr);

        if (larguraPx && alturaPx) {
            viewBox = {
                x: 0,
                y: 0,
                largura: larguraPx,
                altura: alturaPx
            };
        }
    }

    if (!viewBox) {
        throw new Error("SVG sem viewBox ou dimensões suficientes");
    }

    const proporcao = viewBox.largura / viewBox.altura;

    if (larguraMm && !alturaMm) {
        alturaMm = larguraMm / proporcao;
        medidaInferida = true;
    }

    if (alturaMm && !larguraMm) {
        larguraMm = alturaMm * proporcao;
        medidaInferida = true;
    }

    if (!larguraMm || !alturaMm) {
        larguraMm = viewBox.largura;
        alturaMm = viewBox.altura;
        medidaInferida = true;
    }

    if (
        !Number.isFinite(larguraMm) ||
        !Number.isFinite(alturaMm) ||
        larguraMm <= 0 ||
        alturaMm <= 0
    ) {
        throw new Error("Dimensões físicas inválidas");
    }

    const contemRaster = Boolean(svg.querySelector("image"));

    // IMPORTANTE: prefixa os IDs antes de retirar o conteúdo da raiz.
    prefixarIds(svg, `svg${indice}_`);
    normalizarCores(svg);

    const atributosRaiz = atributosHerdaveisDaRaiz(svg);
    const transformRaiz = svg.getAttribute("transform") || "";
    const conteudo = serializarFilhosSvg(svg);

    return {
        id: `item_${indice}`,
        nome: arquivo.name,
        caminho: arquivo.webkitRelativePath || arquivo.name,
        largura: larguraMm,
        altura: alturaMm,
        area: larguraMm * alturaMm,
        viewBox,
        atributosRaiz,
        transformRaiz,
        conteudo,
        medidaInferida,
        contemRaster,
        incluido: true
    };
}

// =====================================================
// SELEÇÃO DE ARQUIVOS
// =====================================================

async function carregarArquivos(fileList) {
    if (leituraEmAndamento) return;

    const todos = Array.from(fileList || []);
    const svgs = todos.filter(file =>
        file.name.toLowerCase().endsWith(".svg") ||
        file.type === "image/svg+xml"
    );

    if (!svgs.length) {
        itensSvg = [];
        arquivosInvalidos = [];
        atualizarListaArquivos();
        gerarPranchas.disabled = true;
        limparSaida();
        definirMensagem("Nenhum arquivo SVG foi encontrado.", true);
        return;
    }

    leituraEmAndamento = true;
    definirStatus("Lendo SVGs...");
    definirMensagem(`Analisando ${svgs.length} arquivo(s)...`);
    gerarPranchas.disabled = true;
    limparSaida();

    const validos = [];
    const invalidos = [];

    for (let i = 0; i < svgs.length; i++) {
        const arquivo = svgs[i];

        try {
            const texto = await arquivo.text();
            validos.push(analisarSvg(texto, arquivo, i + 1));
        }
        catch (erro) {
            invalidos.push({ nome: arquivo.name, erro: erro.message });
        }

        definirStatus(`Lendo ${i + 1}/${svgs.length}`);
    }

    itensSvg = validos;
    arquivosInvalidos = invalidos;
    leituraEmAndamento = false;

    atualizarListaArquivos();
    atualizarEstadoSelecao();

    if (invalidos.length) {
        definirStatus("Arquivos com avisos", "erro");
        definirMensagem(
            `${validos.length} SVG(s) válido(s) e ${invalidos.length} arquivo(s) ignorado(s).`,
            true
        );
    }
    else {
        definirStatus("SVGs carregados", "ok");
        definirMensagem(`${validos.length} SVG(s) pronto(s) para organizar.`);
    }
}

function itensSelecionados() {
    return itensSvg.filter(item => item.incluido !== false);
}

function atualizarEstadoSelecao() {
    const ativos = itensSelecionados();

    gerarPranchas.disabled = leituraEmAndamento || ativos.length === 0;
    selecionarTodos.disabled = itensSvg.length === 0 || itensSvg.every(item => item.incluido !== false);
    desmarcarTodos.disabled = itensSvg.length === 0 || ativos.length === 0;
}

function atualizarPranchasPorSelecao() {
    atualizarListaArquivos();
    atualizarEstadoSelecao();

    const ativos = itensSelecionados();

    if (!itensSvg.length) {
        limparSaida();
        definirMensagem("Nenhum arquivo SVG carregado.");
        return;
    }

    if (!ativos.length) {
        limparSaida();
        definirStatus("Nenhum SVG selecionado");
        definirMensagem("Nenhum arquivo está selecionado para inclusão nas pranchas.", true);
        return;
    }

    gerar();
}

function atualizarListaArquivos() {
    const ativos = itensSelecionados();

    quantidadeArquivos.textContent = itensSvg.length ? `${ativos.length}/${itensSvg.length}` : "0";

    const area = ativos.reduce((soma, item) => soma + item.area, 0);
    areaTotalPecas.textContent = ativos.length ? `${area.toFixed(0)} mm²` : "—";

    if (!itensSvg.length && !arquivosInvalidos.length) {
        listaArquivos.textContent = "Nenhum arquivo selecionado.";
        atualizarEstadoSelecao();
        return;
    }

    const linhas = [];

    for (const item of itensSvg) {
        const avisos = [];
        if (item.medidaInferida) avisos.push("medida inferida");
        if (item.contemRaster) avisos.push("contém imagem raster");

        const marcado = item.incluido !== false ? "checked" : "";
        const classeExcluido = item.incluido !== false ? "" : " excluido";

        linhas.push(`
            <label class="arquivo-item ${avisos.length ? "aviso" : ""}${classeExcluido}">
                <input
                    type="checkbox"
                    class="arquivo-incluir"
                    data-item-id="${escaparHtml(item.id)}"
                    ${marcado}
                    aria-label="Incluir ${escaparHtml(item.nome)} na prancha"
                >
                <span class="arquivo-item-conteudo">
                    <strong title="${escaparHtml(item.caminho)}">${escaparHtml(item.nome)}</strong>
                    <span>
                        ${item.largura.toFixed(1)} × ${item.altura.toFixed(1)} mm
                        ${avisos.length ? ` · ${avisos.join(", ")}` : ""}
                    </span>
                </span>
            </label>
        `);
    }

    for (const item of arquivosInvalidos) {
        linhas.push(`
            <div class="arquivo-item arquivo-item-invalido aviso">
                <span class="arquivo-item-conteudo">
                    <strong>${escaparHtml(item.nome)}</strong>
                    <span>ignorado: ${escaparHtml(item.erro)}</span>
                </span>
            </div>
        `);
    }

    listaArquivos.innerHTML = linhas.join("");
    atualizarEstadoSelecao();
}

function escaparHtml(texto) {
    return String(texto)
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#039;");
}

function escaparXmlAttr(texto) {
    return escaparHtml(texto).replace(/`/g, "&#096;");
}

// =====================================================
// MAXRECTS
// =====================================================

class MaxRectsBin {
    constructor(largura, altura, permitirGiro) {
        this.largura = largura;
        this.altura = altura;
        this.permitirGiro = permitirGiro;
        this.livres = [{ x: 0, y: 0, w: largura, h: altura }];
        this.usados = [];
    }

    inserir(w, h) {
        let melhor = null;

        for (const livre of this.livres) {
            this.avaliarCandidato(livre, w, h, false, candidato => {
                if (!melhor || compararScore(candidato, melhor) < 0) melhor = candidato;
            });

            if (this.permitirGiro && Math.abs(w - h) > 1e-9) {
                this.avaliarCandidato(livre, h, w, true, candidato => {
                    if (!melhor || compararScore(candidato, melhor) < 0) melhor = candidato;
                });
            }
        }

        if (!melhor) return null;

        const usado = {
            x: melhor.x,
            y: melhor.y,
            w: melhor.w,
            h: melhor.h,
            rotacionado: melhor.rotacionado
        };

        this.dividirLivres(usado);
        this.removerContidos();
        this.usados.push(usado);

        return usado;
    }

    avaliarCandidato(livre, w, h, rotacionado, callback) {
        if (w > livre.w + 1e-9 || h > livre.h + 1e-9) return;

        const sobraW = livre.w - w;
        const sobraH = livre.h - h;

        callback({
            x: livre.x,
            y: livre.y,
            w,
            h,
            rotacionado,
            shortSide: Math.min(sobraW, sobraH),
            longSide: Math.max(sobraW, sobraH),
            areaFit: livre.w * livre.h - w * h
        });
    }

    dividirLivres(usado) {
        const novos = [];

        for (const livre of this.livres) {
            if (!intersecta(livre, usado)) {
                novos.push(livre);
                continue;
            }

            if (usado.x > livre.x) {
                novos.push({ x: livre.x, y: livre.y, w: usado.x - livre.x, h: livre.h });
            }

            if (usado.x + usado.w < livre.x + livre.w) {
                novos.push({
                    x: usado.x + usado.w,
                    y: livre.y,
                    w: livre.x + livre.w - (usado.x + usado.w),
                    h: livre.h
                });
            }

            if (usado.y > livre.y) {
                novos.push({ x: livre.x, y: livre.y, w: livre.w, h: usado.y - livre.y });
            }

            if (usado.y + usado.h < livre.y + livre.h) {
                novos.push({
                    x: livre.x,
                    y: usado.y + usado.h,
                    w: livre.w,
                    h: livre.y + livre.h - (usado.y + usado.h)
                });
            }
        }

        this.livres = novos.filter(r => r.w > 1e-7 && r.h > 1e-7);
    }

    removerContidos() {
        for (let i = 0; i < this.livres.length; i++) {
            for (let j = i + 1; j < this.livres.length; j++) {
                const a = this.livres[i];
                const b = this.livres[j];

                if (contidoEm(a, b)) {
                    this.livres.splice(i, 1);
                    i--;
                    break;
                }

                if (contidoEm(b, a)) {
                    this.livres.splice(j, 1);
                    j--;
                }
            }
        }
    }
}

function compararScore(a, b) {
    if (a.shortSide !== b.shortSide) return a.shortSide - b.shortSide;
    if (a.longSide !== b.longSide) return a.longSide - b.longSide;
    return a.areaFit - b.areaFit;
}

function intersecta(a, b) {
    return !(
        b.x >= a.x + a.w ||
        b.x + b.w <= a.x ||
        b.y >= a.y + a.h ||
        b.y + b.h <= a.y
    );
}

function contidoEm(a, b) {
    return (
        a.x >= b.x - 1e-9 &&
        a.y >= b.y - 1e-9 &&
        a.x + a.w <= b.x + b.w + 1e-9 &&
        a.y + a.h <= b.y + b.h + 1e-9
    );
}

// =====================================================
// EMPACOTAMENTO
// =====================================================

function ordenarItensParaPacking(itens) {
    return [...itens].sort((a, b) => {
        const maxA = Math.max(a.largura, a.altura);
        const maxB = Math.max(b.largura, b.altura);

        if (Math.abs(b.area - a.area) > 1e-9) return b.area - a.area;
        if (Math.abs(maxB - maxA) > 1e-9) return maxB - maxA;
        return a.nome.localeCompare(b.nome, "pt-BR");
    });
}

function empacotar(itens, paginaW, paginaH, margem, gap, rotacao) {
    const areaW = paginaW - 2 * margem;
    const areaH = paginaH - 2 * margem;

    if (areaW <= 0 || areaH <= 0) {
        throw new Error("A margem é maior que a área disponível da folha.");
    }

    const fila = ordenarItensParaPacking(itens);
    const oversize = [];
    const restantes = [];

    for (const item of fila) {
        const cabeNormal = item.largura <= areaW + 1e-9 && item.altura <= areaH + 1e-9;
        const cabeGiro = rotacao && item.altura <= areaW + 1e-9 && item.largura <= areaH + 1e-9;

        if (!cabeNormal && !cabeGiro) oversize.push(item);
        else restantes.push(item);
    }

    const paginas = [];
    let pendentes = restantes;

    const binW = areaW + gap;
    const binH = areaH + gap;

    while (pendentes.length) {
        const bin = new MaxRectsBin(binW, binH, rotacao);
        const colocados = [];
        const naoColocados = [];

        for (const item of pendentes) {
            const node = bin.inserir(item.largura + gap, item.altura + gap);

            if (!node) {
                naoColocados.push(item);
                continue;
            }

            colocados.push({
                item,
                x: margem + node.x,
                y: margem + node.y,
                rotacionado: node.rotacionado,
                larguraOcupada: node.rotacionado ? item.altura : item.largura,
                alturaOcupada: node.rotacionado ? item.largura : item.altura
            });
        }

        if (!colocados.length) {
            oversize.push(...naoColocados);
            break;
        }

        paginas.push(colocados);
        pendentes = naoColocados;
    }

    const areaUtil = areaW * areaH;
    const ocupacoes = paginas.map(pagina =>
        pagina.reduce((soma, p) => soma + p.item.area, 0) / areaUtil
    );

    return { paginas, oversize, paginaW, paginaH, areaW, areaH, ocupacoes };
}

function escolherMelhorOrientacao(itens, formato, orientacao, margem, gap, rotacao) {
    const base = FORMATOS_FOLHA[formato];

    const retrato = () => empacotar(itens, base.largura, base.altura, margem, gap, rotacao);
    const paisagem = () => empacotar(itens, base.altura, base.largura, margem, gap, rotacao);

    if (orientacao === "retrato") return { ...retrato(), orientacao: "Retrato" };
    if (orientacao === "paisagem") return { ...paisagem(), orientacao: "Paisagem" };

    const r = retrato();
    const p = paisagem();

    const scoreR = [r.oversize.length, r.paginas.length, -(r.ocupacoes[0] || 0)];
    const scoreP = [p.oversize.length, p.paginas.length, -(p.ocupacoes[0] || 0)];

    return compararVetores(scoreR, scoreP) <= 0
        ? { ...r, orientacao: "Retrato" }
        : { ...p, orientacao: "Paisagem" };
}

function compararVetores(a, b) {
    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        const av = a[i] ?? 0;
        const bv = b[i] ?? 0;
        if (av < bv) return -1;
        if (av > bv) return 1;
    }
    return 0;
}

// =====================================================
// SVG FINAL - FLATTEN / K40
// =====================================================

function atributosParaMarkup(attrs) {
    return Object.entries(attrs || {})
        .map(([nome, valor]) => `${nome}="${escaparXmlAttr(valor)}"`)
        .join(" ");
}

function idSeguroPeca(indice) {
    return `peca_${String(indice + 1).padStart(3, "0")}`;
}

function markupItemPosicionado(posicao, indice) {
    const item = posicao.item;
    const vb = item.viewBox;

    const sx = item.largura / vb.largura;
    const sy = item.altura / vb.altura;
    const tx = -vb.x * sx;
    const ty = -vb.y * sy;

    const transformNormalizacao = `matrix(${fmt(sx)} 0 0 ${fmt(sy)} ${fmt(tx)} ${fmt(ty)})`;
    const transformPosicao = !posicao.rotacionado
        ? `translate(${fmt(posicao.x)} ${fmt(posicao.y)})`
        : `translate(${fmt(posicao.x + item.altura)} ${fmt(posicao.y)}) rotate(90)`;

    const attrsRaiz = atributosParaMarkup(item.atributosRaiz);
    const attrsRaizComEspaco = attrsRaiz ? ` ${attrsRaiz}` : "";

    // Um único <g> por peça. Isso é intencional: evita os grupos artificiais
    // g1/g2/... e faz a seleção no painel Objects do Inkscape corresponder
    // exatamente ao desenho daquela peça.
    const transformCompleto = [
        transformPosicao,
        transformNormalizacao,
        item.transformRaiz || ""
    ].filter(Boolean).join(" ");

    return `
    <!-- ${escaparComentario(item.nome)}${posicao.rotacionado ? " | rotacionado 90 graus" : ""} -->
    <g id="${idSeguroPeca(indice)}"
       inkscape:label="${escaparXmlAttr(item.nome)}"
       data-arquivo="${escaparXmlAttr(item.nome)}"
       transform="${escaparXmlAttr(transformCompleto)}"${attrsRaizComEspaco}>
${item.conteudo}
    </g>`;
}

function criarSvgPrancha(pagina, paginaW, paginaH, formato, numero) {
    const conteudo = pagina.map((posicao, indice) => markupItemPosicionado(posicao, indice)).join("\n");

    const svg = `<svg
    xmlns="http://www.w3.org/2000/svg"
    xmlns:xlink="http://www.w3.org/1999/xlink"
    xmlns:inkscape="http://www.inkscape.org/namespaces/inkscape"
    version="1.1"
    viewBox="0 0 ${fmt(paginaW)} ${fmt(paginaH)}"
    width="${fmt(paginaW)}mm"
    height="${fmt(paginaH)}mm"
    preserveAspectRatio="xMinYMin meet"
    shape-rendering="geometricPrecision"
>
    <title>Prancha ${formato} para corte - ${numero}</title>
    <desc>Gerada pelo Agregador de SVGs - NuRIA v${VERSAO_APLICACAO}. Compatível com K40 Whisperer: sem SVGs aninhados.</desc>
${conteudo}
</svg>`;

    validarEstruturaK40(svg);
    return svg;
}

function validarEstruturaK40(svgTexto) {
    const doc = new DOMParser().parseFromString(svgTexto, "image/svg+xml");
    if (doc.querySelector("parsererror")) {
        throw new Error("Falha interna: SVG final inválido.");
    }

    // Só pode existir o <svg> raiz. SVGs aninhados fazem o K40 Whisperer
    // ignorar o conteúdo vetorial interno.
    const todosSvg = doc.querySelectorAll("svg");
    if (todosSvg.length !== 1) {
        throw new Error("Falha interna: foi detectado SVG aninhado no arquivo final.");
    }
}

function escaparComentario(texto) {
    return String(texto).replace(/--/g, "—");
}

function fmt(numero) {
    const arredondado = Math.round(numero * 1000000) / 1000000;
    return Number.isInteger(arredondado)
        ? String(arredondado)
        : String(arredondado).replace(/0+$/, "").replace(/\.$/, "");
}

function nomePrancha(formato, numero) {
    return `prancha_${formato}_corte_${numero}.svg`;
}

// =====================================================
// GERAR PRANCHAS
// =====================================================

function gerar() {
    const itensAtivos = itensSelecionados();

    if (!itensAtivos.length) {
        definirMensagem("Selecione pelo menos um arquivo SVG para incluir na prancha.", true);
        return;
    }

    const formato = formatoFolha.value;
    const orientacao = orientacaoFolha.value;
    const margem = Number(margemFolha.value);
    const gap = Number(espacamentoPecas.value);
    const rotacao = permitirRotacao.checked;

    if (!Number.isFinite(margem) || margem < 0) {
        definirMensagem("Margem inválida.", true);
        return;
    }

    if (!Number.isFinite(gap) || gap < 0) {
        definirMensagem("Espaçamento inválido.", true);
        return;
    }

    definirStatus("Otimizando...");
    definirMensagem("Organizando as peças nas folhas...");

    try {
        const resultado = escolherMelhorOrientacao(
            itensAtivos,
            formato,
            orientacao,
            margem,
            gap,
            rotacao
        );

        if (resultado.oversize.length) {
            const nomes = resultado.oversize.map(item => item.nome).join(", ");
            definirStatus("Peças grandes demais", "erro");
            definirMensagem(
                `Não foi possível gerar: ${resultado.oversize.length} peça(s) não cabem na área útil da folha: ${nomes}`,
                true
            );
            limparSaida();
            return;
        }

        pranchas = resultado.paginas.map((pagina, i) => ({
            numero: i + 1,
            formato,
            orientacao: resultado.orientacao,
            largura: resultado.paginaW,
            altura: resultado.paginaH,
            ocupacao: resultado.ocupacoes[i] || 0,
            itens: pagina,
            nome: nomePrancha(formato, i + 1),
            svg: criarSvgPrancha(
                pagina,
                resultado.paginaW,
                resultado.paginaH,
                formato,
                i + 1
            )
        }));

        indicePrancha = 0;
        atualizarPreview();

        baixarPrancha.disabled = false;
        baixarTodas.disabled = false;

        resumoPranchas.textContent = `${pranchas.length} folha(s) · ${resultado.orientacao}`;
        definirStatus("Pranchas prontas", "ok");
        definirMensagem(
            `${itensAtivos.length} peça(s) distribuída(s) em ${pranchas.length} prancha(s) ${formato}. SVG final achatado para K40 Whisperer.`
        );
    }
    catch (erro) {
        console.error(erro);
        limparSaida();
        definirStatus("Erro", "erro");
        definirMensagem(`Erro: ${erro.message}`, true);
    }
}

// =====================================================
// PREVIEW
// =====================================================

function atualizarPreview() {
    if (!pranchas.length) return;

    const prancha = pranchas[indicePrancha];

    indicadorPrancha.textContent = `Prancha ${indicePrancha + 1} de ${pranchas.length}`;
    pranchaAnterior.disabled = indicePrancha === 0;
    proximaPrancha.disabled = indicePrancha === pranchas.length - 1;

    const maxW = 680;
    const maxH = 680;
    const escala = Math.min(maxW / prancha.largura, maxH / prancha.altura);

    const previewW = prancha.largura * escala;
    const previewH = prancha.altura * escala;

    previewFolha.className = "preview-folha";
    previewFolha.style.width = `${previewW}px`;
    previewFolha.style.height = `${previewH}px`;
    previewFolha.innerHTML = prancha.svg;

    if (exibirNomes.checked) {
        for (const pos of prancha.itens) {
            const rotW = pos.rotacionado ? pos.item.altura : pos.item.largura;

            const label = document.createElement("div");
            label.className = "rotulo-preview";
            label.textContent = pos.item.nome;
            label.title = pos.item.nome;
            label.style.left = `${pos.x * escala + 2}px`;
            label.style.top = `${pos.y * escala + 2}px`;
            label.style.maxWidth = `${Math.max(35, rotW * escala - 4)}px`;

            previewFolha.appendChild(label);
        }
    }

    const nomes = prancha.itens.map(p => p.item.nome).join(" · ");

    detalhesPrancha.innerHTML = `
        <strong>${escaparHtml(prancha.nome)}</strong> ·
        ${prancha.largura.toFixed(0)} × ${prancha.altura.toFixed(0)} mm ·
        ${prancha.itens.length} peça(s) ·
        aproveitamento geométrico ${Math.round(prancha.ocupacao * 100)}%<br>
        ${escaparHtml(nomes)}
    `;
}

// =====================================================
// DOWNLOAD
// =====================================================

function conteudoSvgComCabecalho(svg) {
    return `<?xml version="1.0" encoding="UTF-8"?>\n${svg}`;
}

function baixarTexto(nome, conteudo, tipo = "image/svg+xml;charset=utf-8") {
    const blob = new Blob([conteudo], { type: tipo });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");

    link.href = url;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();

    setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function baixarAtual() {
    if (!pranchas.length) return;

    const prancha = pranchas[indicePrancha];
    baixarTexto(prancha.nome, conteudoSvgComCabecalho(prancha.svg));
}

async function baixarZip() {
    if (!pranchas.length) return;

    if (typeof JSZip !== "function") {
        definirMensagem("JSZip não foi carregado. Baixe as pranchas individualmente.", true);
        return;
    }

    baixarTodas.disabled = true;
    baixarTodas.textContent = "Gerando ZIP...";

    try {
        const zip = new JSZip();

        for (const prancha of pranchas) {
            zip.file(prancha.nome, conteudoSvgComCabecalho(prancha.svg));
        }

        const blob = await zip.generateAsync({ type: "blob" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");

        link.href = url;
        link.download = `pranchas_${formatoFolha.value}_corte.zip`;
        document.body.appendChild(link);
        link.click();
        link.remove();

        setTimeout(() => URL.revokeObjectURL(url), 1000);
        definirMensagem(`${pranchas.length} prancha(s) incluída(s) no ZIP.`);
    }
    catch (erro) {
        console.error(erro);
        definirMensagem(`Erro ao criar ZIP: ${erro.message}`, true);
    }
    finally {
        baixarTodas.disabled = false;
        baixarTodas.textContent = "Baixar todas (.zip)";
    }
}

// =====================================================
// EVENTOS
// =====================================================

listaArquivos.addEventListener("change", event => {
    const checkbox = event.target.closest(".arquivo-incluir");
    if (!checkbox) return;

    const item = itensSvg.find(candidato => candidato.id === checkbox.dataset.itemId);
    if (!item) return;

    item.incluido = checkbox.checked;
    atualizarPranchasPorSelecao();
});

selecionarTodos.addEventListener("click", () => {
    for (const item of itensSvg) item.incluido = true;
    atualizarPranchasPorSelecao();
});

desmarcarTodos.addEventListener("click", () => {
    for (const item of itensSvg) item.incluido = false;
    atualizarPranchasPorSelecao();
});

inputPasta.addEventListener("change", event => carregarArquivos(event.target.files));
inputArquivos.addEventListener("change", event => carregarArquivos(event.target.files));

gerarPranchas.addEventListener("click", gerar);
baixarPrancha.addEventListener("click", baixarAtual);
baixarTodas.addEventListener("click", baixarZip);

pranchaAnterior.addEventListener("click", () => {
    if (indicePrancha <= 0) return;
    indicePrancha--;
    atualizarPreview();
});

proximaPrancha.addEventListener("click", () => {
    if (indicePrancha >= pranchas.length - 1) return;
    indicePrancha++;
    atualizarPreview();
});

exibirNomes.addEventListener("change", () => {
    if (pranchas.length) atualizarPreview();
});

[
    formatoFolha,
    orientacaoFolha,
    margemFolha,
    espacamentoPecas,
    permitirRotacao
].forEach(controle => {
    controle.addEventListener("change", () => {
        exemploNomeArquivo.textContent = `prancha_${formatoFolha.value}_corte_1.svg`;
        if (pranchas.length) {
            limparSaida();
            definirMensagem("Parâmetros alterados. Clique novamente em “Gerar pranchas”.");
        }
    });
});

margemFolha.addEventListener("input", () => {
    if (pranchas.length) limparSaida();
});

espacamentoPecas.addEventListener("input", () => {
    if (pranchas.length) limparSaida();
});

// =====================================================
// INICIALIZAÇÃO
// =====================================================

function iniciar() {
    exemploNomeArquivo.textContent = `prancha_${formatoFolha.value}_corte_1.svg`;

    if (versaoAplicacao) {
        versaoAplicacao.textContent = `v${VERSAO_APLICACAO}`;
        versaoAplicacao.title = `Agregador de SVGs - versão ${VERSAO_APLICACAO}`;
    }

    limparSaida();
    atualizarListaArquivos();
    atualizarEstadoSelecao();
    definirStatus("Pronto", "ok");
}

iniciar();
