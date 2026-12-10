# Agregador de SVGs — NuRIA

Ferramenta web para reunir vários arquivos SVG em pranchas padronizadas, preservando as dimensões originais das peças e buscando aproveitar ao máximo a área disponível.

Foi pensada para organizar conjuntos de chaveiros, cards e outras peças antes do envio ao software da cortadora laser.

## Formatos disponíveis

- **A4** — 210 × 297 mm
- **A3** — 297 × 420 mm
- **B5 (ISO)** — 176 × 250 mm

A orientação pode ser:

- automática;
- retrato;
- paisagem.

No modo automático, o programa testa retrato e paisagem e escolhe a alternativa que utiliza menos folhas.

## Como utilizar

1. Clique em **Selecionar pasta** e escolha uma pasta contendo arquivos SVG.
2. Como alternativa, use **Selecionar SVGs** para escolher arquivos individualmente.
3. Escolha o formato da prancha.
4. Ajuste a margem externa e o espaçamento entre peças.
5. Mantenha **Permitir rotação de 90°** ativado para melhorar o aproveitamento da folha.
6. Clique em **Gerar pranchas**.
7. Navegue entre as folhas geradas.
8. Baixe a prancha atual ou todas em um arquivo ZIP.

Todo o processamento ocorre localmente no navegador. Os SVGs não são enviados para um servidor.

## Organização automática

A ferramenta utiliza uma estratégia de empacotamento baseada em **MaxRects / Best Short Side Fit**.

Antes do empacotamento, as peças são ordenadas por tamanho. Para cada folha o programa procura posições livres adequadas e, quando permitido, testa também uma rotação de 90°.

Se as peças não couberem em uma única folha, novas pranchas são criadas automaticamente até que todos os arquivos sejam posicionados.

## Dimensões

A ferramenta não redimensiona as peças para fazê-las caber. As dimensões físicas dos SVGs são preservadas.

São reconhecidas dimensões em:

- mm;
- cm;
- in;
- pt;
- pc;
- px.

Quando um arquivo não possui `width` e `height` físicos, mas possui `viewBox`, a ferramenta utiliza as dimensões do `viewBox` como milímetros e exibe o aviso **medida inferida**.

Para arquivos gerados pelas ferramentas NuRIA, que usam coordenadas em milímetros, esse comportamento é compatível com o padrão adotado.

## Margem e espaçamento

### Margem externa

Define a distância mínima entre as peças e os limites da folha.

Valor inicial:

```text
5 mm
```

### Espaçamento

Define a distância mínima reservada entre os retângulos de ocupação das peças.

Valor inicial:

```text
2 mm
```

## Rotação

Quando **Permitir rotação de 90°** estiver marcada, uma peça pode ser posicionada na orientação original ou girada 90°.

A rotação:

- não altera o tamanho físico;
- não altera as cores;
- não altera a geometria interna;
- serve apenas para melhorar o aproveitamento da prancha.

## Nomes dos arquivos

As pranchas são nomeadas automaticamente.

Exemplo para A4:

```text
prancha_A4_corte_1.svg
prancha_A4_corte_2.svg
prancha_A4_corte_3.svg
```

Para A3:

```text
prancha_A3_corte_1.svg
```

Para B5:

```text
prancha_B5_corte_1.svg
```

O botão **Baixar todas (.zip)** cria um arquivo contendo todas as pranchas SVG geradas.

## Conteúdo dos SVGs

O agregador não reconstrói os desenhos. Cada SVG original é inserido como um SVG aninhado dentro da prancha consolidada.

Isso permite preservar, na maior parte dos arquivos vetoriais comuns:

- paths;
- cores;
- grupos;
- defs;
- gradientes;
- referências internas por ID;
- textos;
- transformações.

IDs internos são prefixados automaticamente para reduzir o risco de conflito entre arquivos diferentes colocados na mesma folha.

## Arquivos com imagens raster

Caso um SVG contenha uma tag `<image>`, a ferramenta exibe o aviso **contém imagem raster**.

O arquivo ainda pode ser incluído, mas seu funcionamento dependerá de como essa imagem foi incorporada ao SVG. Para corte e gravação vetorial, prefira arquivos formados exclusivamente por geometria vetorial.

## Arquivos grandes demais

Se uma peça não couber na área útil da folha nem mesmo com rotação de 90°, nenhuma prancha final é gerada e o programa informa quais arquivos excedem a área disponível.

A ferramenta não reduz automaticamente a peça, evitando alterações acidentais de escala.

## Prévia

A opção **Mostrar nomes na prévia** adiciona etiquetas sobre as peças apenas na interface do navegador.

Esses nomes **não são incluídos no SVG final**.

## Teste local

Na pasta do projeto:

```bash
python3 -m http.server 8000 > servidor.log 2>&1 &
```

Depois abra:

```text
http://localhost:8000
```

Para encerrar:

```bash
pkill -f "http.server 8000"
```

## Estrutura

```text
.
├── index.html
├── style.css
├── script.js
└── README.md
```

## Dependência

A única biblioteca externa é o **JSZip**, utilizada para criar o download de todas as pranchas em um único arquivo ZIP.

O empacotamento e a geração dos SVGs são executados diretamente pelo JavaScript da aplicação.

## Projeto

Desenvolvido no contexto das atividades do **NuRIA — Núcleo de Pesquisas em Robótica e IA**.

## Seleção individual dos arquivos

Depois de carregar uma pasta ou vários SVGs, cada arquivo válido aparece com uma caixa de seleção.

- arquivos marcados são incluídos nas pranchas;
- arquivos desmarcados permanecem na lista, mas são excluídos do empacotamento;
- é possível incluí-los novamente a qualquer momento;
- os botões **Selecionar todos** e **Desmarcar todos** permitem alterar a seleção em lote.

Ao marcar ou desmarcar um arquivo, as pranchas são **recalculadas automaticamente**. Não é necessário pressionar novamente **Gerar pranchas**. A distribuição, a quantidade de folhas e o aproveitamento são atualizados imediatamente.

## Google Analytics 4

Consulte a [documentação central de monitoramento](https://github.com/ubuntumaker-hto/ubuntumaker-hto.github.io/blob/main/docs/MONITORAMENTO.md) para ver o inventário, o painel Data Studio e as pendências administrativas.

Versão configurada para produção: **4.2.0**.

A integração usa o ID de medição `G-M36REG812P` e Consent Mode básico. O aviso oferece **Aceitar** e **Recusar**. **Preferências de cookies**, ao final da página, permite alterar a decisão. A preferência e o prefixo de cookies são exclusivos desta ferramenta. A revogação bloqueia eventos futuros e remove os cookies de estatísticas da ferramenta.

A ferramenta usa `environment: "production"`. A tag só carrega com consentimento, a página oficial <https://ubuntumaker-hto.github.io/agregador-svgs/> (ou seu `index.html`) e ausência de parâmetros de consulta. Ambas as rotas usam a URL canônica e o título **Agregador de SVGs - NuRIA**. Prévias e endereços locais ficam fora da coleta.

O módulo envia manualmente uma visualização da página com a URL canônica, sem incluir parâmetros de consulta, conteúdo inserido ou arquivos nessa visualização. O código desativa os sinais do Google e a personalização de anúncios.

A configuração efetiva da Medição otimizada ainda precisa ser conferida no fluxo web do GA4. A configuração esperada mantém a Medição otimizada, os sinais do Google, a personalização de anúncios, a coleta de dados fornecidos pelo usuário e as integrações publicitárias desativados.

Nos testes automatizados, sirva os arquivos pela interceptação de requisições do navegador. Para validar o consentimento no modo de produção simulado, intercepte a origem oficial, a tag e o endpoint do Google. Não envie eventos reais.
