# Modulo: QR Codes

## Objetivo

Gerar etiquetas QR para identificacao fisica de bens patrimoniais.

## Tela

- Rota: `/app/qrcodes`
- Pagina: `apps/web/src/pages/QRCodesPage.tsx`

## Recursos Implementados

- Geracao individual de QR.
- Geracao em lote.
- Selecao de tamanho.
- Templates de etiqueta.
- Download e impressao.
- Geracao de PDF de etiquetas no frontend.

## Payload QR

O payload gerado inclui:

- `system`
- `code`
- `assetId`
- `name`
- `department`

## API

- `GET /api/qr/assets/:id`
- `POST /api/qr/batch`

## Modelos

- `Asset`
- `Department`

## Pontos de Atencao

O QR e usado como apoio operacional. A leitura por camera ainda nao e obrigatoria; o inventario possui entrada secundaria manual/colada para codigo ou payload.
