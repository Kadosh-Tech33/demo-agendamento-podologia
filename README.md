# Tília Podologia: demonstração de agendamento

Protótipo clicável de agendamento online, criado pela Kadosh Tech. O paciente escolhe serviço, profissional e horário. A clínica acompanha a agenda do dia e da semana, confirma, remarca, cancela e bloqueia horários.

> **Projeto demonstração, empresa fictícia.** Clínica, equipe, pacientes, endereço e telefones são inventados. Os dados ficam só no navegador (localStorage) e nenhuma mensagem é enviada.

## Como rodar

Não há instalação nem build. Com o Node instalado, na pasta do projeto:

```
npx serve
```

- Paciente: `http://localhost:3000`
- Clínica: `http://localhost:3000/clinica`

Abra as duas visões em abas lado a lado: o que muda em uma aparece na outra.

## Publicação

Cada push na `main` publica o site no GitHub Pages pelo workflow em `.github/workflows/pages.yml`. As páginas têm `noindex`.

## Créditos

- Foto da recepção: [Pexels, foto 6627900](https://www.pexels.com/pt-br/foto/mulher-olhando-vendo-consultorio-6627900/), [licença Pexels](https://www.pexels.com/license/), com recorte e ajuste de cor. A pessoa da foto não faz parte da equipe fictícia.
- Fontes: Newsreader e Instrument Sans, licença SIL Open Font License (textos em `fonts/`).
