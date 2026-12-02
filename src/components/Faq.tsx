import { useState } from 'react'
import { whatsappLink, trackWhatsappLead, DATAS_LONGAS } from '../lib/contact'

type FaqItem = {
  pergunta: string
  resposta: string
}

const faqs: FaqItem[] = [
  // 04/09/2026: a primeira duvida de quem chega pela campanha "escolhe a data".
  // Resposta na regra da Maninha: ainda nao temos data; quem tem um dia em mente fala com a equipe.
  {
    pergunta: 'Qual é a data da próxima Tardezinha?',
    // 27/09/2026: a data vem de DATAS_LONGAS; sem edicao pela frente, volta o texto da campanha.
    resposta: DATAS_LONGAS
      ? `As próximas são ${DATAS_LONGAS}. Tem outro dia em mente? A partir de 15 crianças a casa abre um dia pra tua turma — escolhe no formulário de grupo ou fala com a equipe no WhatsApp. Escolher o dia é o pedido: quem confirma é a equipe, depois de conferir a agenda. 🎈`
      : 'Não tem data fixa no calendário agora — a Tardezinha nasce do dia que as famílias escolhem. A partir de 15 crianças a casa abre um dia pra tua turma: não precisa ser domingo, e o horário a gente combina. Escolhe no formulário de grupo ou fala com a equipe no WhatsApp. Escolher o dia é o pedido: quem confirma é a equipe, depois de conferir a agenda. 🎈',
  },
  {
    pergunta: 'E se chover no dia?',
    resposta:
      'A festa rola normal. Nossa Casa de Festas tem 500m² de área coberta — chuva não atrapalha em nada. ☔',
  },
  {
    pergunta: 'Como faço pra confirmar e pagar?',
    resposta:
      'É só clicar no botão verde e chamar no WhatsApp. Pagamento via Pix — rápido e prático.',
  },
  {
    pergunta: 'Adulto paga entrada?',
    resposta:
      'Não. Adulto não paga entrada — paga apenas o que consumir no bar (cerveja, refri, água, lanches).',
  },
  {
    pergunta: 'Tem valor especial pra grupo?',
    resposta:
      'Sim: juntando 15 crianças, a casa abre uma Tardezinha pra tua turma, na data que combinarmos, a R$ 45 por criança (acompanhante não paga). Dá pra garantir antes o lanche por R$ 20 por criança. A edição segue aberta pra outras famílias — é isso que segura o preço.',
  },
  {
    pergunta: 'Tem onde estacionar?',
    resposta:
      'Sim! A rua é bem tranquila e sempre tem vaga na porta. 🚗',
  },
  {
    pergunta: 'Posso ficar acompanhando ou tenho que sair?',
    resposta:
      'Tu escolhe — mas a Tardezinha foi pensada pra tu APROVEITAR teu tempo fora. A criançada fica em boas mãos com a equipe de monitoria. Tu busca no final do turno.',
  },
  {
    pergunta: 'Crianças menores de 5 anos podem ir?',
    resposta:
      'A partir de 5 anos a criança fica sem acompanhante com a equipe de monitoria. Menores de 5 podem participar desde que acompanhados de um responsável o tempo todo.',
  },
  {
    // 02/12/2026 (Maninha): toda criança paga, de qualquer idade; o adulto segue sem pagar.
    pergunta: 'Criança pequena paga?',
    resposta:
      'Paga, sim: toda criança paga a entrada, de qualquer idade. A Tardezinha é uma tarde num parque de brinquedos, e quem traz a criança traz pra ela se divertir. O adulto que acompanha segue sem pagar.',
  },
  {
    pergunta: 'O que tá incluso no ingresso?',
    resposta:
      'Mais de 20 brinquedos liberados (Tobogã, Escalada, Nerf Inflável e muito mais) + pipoca e água liberada. Quer mais coisa? Tem o bar funcionando durante todo o evento.',
  },
  {
    pergunta: 'Minha criança tem alergia alimentar, como funciona?',
    resposta:
      'Avisa a gente na hora da inscrição que a equipe fica ciente. A pipoca cortesia é simples (milho e sal), e no bar tu escolhe o que faz sentido pra tua criança.',
  },
  {
    pergunta: 'Posso cancelar se acontecer algum imprevisto?',
    resposta:
      'Sim. Cancelamentos com até 48h de antecedência geram crédito pra próxima edição da Tardezinha. Tu não perde o valor pago — só transfere pro próximo evento.',
  },
]

function Item({ item, isOpen, onToggle }: { item: FaqItem; isOpen: boolean; onToggle: () => void }) {
  return (
    <div className="overflow-hidden rounded-2xl border-2 border-sdb-purple/15 bg-white shadow-sm transition hover:border-sdb-purple/40">
      <button
        type="button"
        onClick={onToggle}
        className="flex w-full items-center justify-between gap-4 p-5 text-left"
        aria-expanded={isOpen}
      >
        <span className="font-display text-lg text-sdb-purple sm:text-xl">
          {item.pergunta}
        </span>
        <span
          className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-sdb-purple text-xl text-white transition-transform ${
            isOpen ? 'rotate-45' : ''
          }`}
          aria-hidden
        >
          +
        </span>
      </button>
      <div
        className={`grid transition-all duration-300 ${
          isOpen ? 'grid-rows-[1fr] opacity-100' : 'grid-rows-[0fr] opacity-0'
        }`}
      >
        <div className="overflow-hidden">
          <p className="px-5 pb-5 text-base text-sdb-text/80">{item.resposta}</p>
        </div>
      </div>
    </div>
  )
}

export function Faq() {
  const [openIndex, setOpenIndex] = useState<number | null>(0)

  return (
    <section className="bg-sdb-yellow-soft px-6 py-20">
      <div className="mx-auto max-w-3xl">
        <div className="text-center">
          <p className="mb-2 inline-block rounded-full bg-sdb-purple px-4 py-1 text-sm font-bold text-white uppercase tracking-wider">
            Dúvidas frequentes
          </p>
          <h2 className="font-display text-4xl text-sdb-purple sm:text-5xl">
            Ainda tá em dúvida?
          </h2>
          <p className="mx-auto mt-4 max-w-xl text-sdb-text/70">
            A gente respondeu as perguntas mais comuns aqui embaixo. Se a tua não tá listada, é só chamar no WhatsApp.
          </p>
        </div>

        <div className="mt-10 space-y-3">
          {faqs.map((item, i) => (
            <Item
              key={item.pergunta}
              item={item}
              isOpen={openIndex === i}
              onToggle={() => setOpenIndex(openIndex === i ? null : i)}
            />
          ))}
        </div>

        {/* CTA final */}
        <div className="mt-10 rounded-2xl bg-white p-6 text-center shadow-md">
          <p className="text-sdb-text/80">
            Tem outra dúvida? Chama no WhatsApp que a gente responde rapidinho.
          </p>
          <a
            href={whatsappLink('Oi! Tenho uma dúvida sobre a Tardezinha Show de Bola.')}
            target="_blank"
            rel="noopener noreferrer"
            onClick={trackWhatsappLead}
            className="mt-4 inline-block rounded-full bg-sdb-purple px-6 py-3 font-display text-white transition hover:bg-sdb-purple-dark hover:scale-105"
          >
            💬 Tirar dúvida no WhatsApp
          </a>
        </div>
      </div>
    </section>
  )
}
