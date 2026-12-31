import { useRef } from "react";
import {
  Table2,
  LayoutDashboard,
  Receipt,
  Users,
  ArrowLeftRight,
  Tags,
  KeyRound,
  Share2,
  Plus,
  BookOpen,
  Info,
  CircleUserRound,
  Menu,
  X,
} from "lucide-react";
import { Button } from "./ui/button";
import { useApp } from "@/contexts/AppContext";
import { InstallApp } from "./InstallApp";
const sections = [
  "Resumo",
  "Extrato",
  "Divisão",
  "Acertos",
  "Categorias",
  "Permissões",
  "Compartilhar",
];
const icons = [
  LayoutDashboard,
  Receipt,
  Users,
  ArrowLeftRight,
  Tags,
  KeyRound,
  Share2,
];
export function LoadingScreen() {
  return (
    <main className="loading" role="status">
      <img width="84" height="84" src={process.env.APP_SYMBOL} alt="" />
      Carregando Viaja Junto…
    </main>
  );
}
export function EventNav({
  tab,
  setTab,
  owner,
  add,
}: {
  tab: number;
  setTab: (i: number) => void;
  owner: boolean;
  add?: () => void;
}) {
  const faq = useRef<HTMLDialogElement>(null);
  return (
    <>
      <HelpDialog faq={faq} />
      <nav className={add ? "canAdd" : ""} aria-label="Evento">
        {[0, 1, 2, 3, 4, ...(owner ? [6, 5] : [])].map((i) => {
          const label = sections[i];
          const Icon = icons[i];
          return (
            <Button
              key={label}
              aria-current={tab === i ? "page" : undefined}
              className={
                (tab === i ? "active" : "") + (i >= 4 ? " extraNav" : "")
              }
              onClick={() => setTab(i)}
            >
              <Icon aria-hidden="true" />
              {label}
            </Button>
          );
        })}
        <Button
          className="extraNav"
          aria-haspopup="dialog"
          onClick={() => {
            faq.current?.showModal();
            faq.current?.scrollTo(0, 0);
          }}
        >
          <BookOpen aria-hidden="true" />
          Ajuda
        </Button>
        <Button
          aria-current={tab === 7 ? "page" : undefined}
          className={tab === 7 ? "extraNav active" : "extraNav"}
          onClick={() => setTab(7)}
        >
          <Table2 aria-hidden="true" />
          Relatório geral
        </Button>
        {add && (
          <Button
            className="addEntry primary"
            aria-label="Novo lançamento"
            onClick={add}
          >
            <Plus />
            <span>Lançamento</span>
          </Button>
        )}
        <small>Versão {process.env.APP_VERSION}</small>
      </nav>
    </>
  );
}
const help = [
  [
    "Como conferir a divisão de uma despesa?",
    "Abra Relatório geral no menu ou no resumo do evento. O PDF inclui todos os grupos. Escolha se quer incluir cotas, despesas detalhadas e histórico de acertos. Você pode visualizar, baixar ou compartilhar o arquivo.",
  ],
  [
    "Como escolher as categorias da viagem?",
    "Em Menu → Categorias, marque ou desmarque ao lado do nome. A mudança é salva automaticamente. As categorias desativadas somem de novos lançamentos e das cotas. Os gastos anteriores continuam no saldo e no histórico.",
  ],
  [
    "Como encerrar ou reabrir o evento?",
    "No Resumo, o proprietário pode tocar em Alterar status. Em acerto só é possível registrar pagamentos. Para corrigir despesas ou pagamentos, volte a Em andamento. Finalize quando os saldos estiverem zerados.",
  ],
  [
    "Como começar?",
    "Crie um evento. Em Divisão, adicione pessoas, casais ou famílias. Em Categorias, defina o que o grupo vai dividir.",
  ],
  [
    "Como excluir alguém do churrasco?",
    "Em Categorias, edite Churrasco e deixe a cota dessa pessoa em zero. As cotas de bebidas e das outras categorias continuam iguais. Quem pagou pode receber mesmo com cota zero.",
  ],
  [
    "Como dividir o aluguel por dias?",
    "Use uma cota por dia de cada grupo. Para cobrar por pessoa e por dia, multiplique a quantidade de pessoas pelos dias. Uma família de 3 pessoas por 2 dias fica com 6 cotas. Alterações recalculam todos os lançamentos da categoria.",
  ],
  [
    "Como registrar um acerto?",
    "Em Acertos, confira quem paga a quem. Registre a transferência só depois do pagamento. Acertos reduzem o saldo pendente sem aumentar as despesas.",
  ],
  [
    "Quem pode alterar o evento?",
    "O proprietário gerencia Permissões. O editor pode alterar os dados. O leitor apenas consulta. Para receber acesso por e-mail, a pessoa precisa entrar antes com a conta verificada.",
  ],
  [
    "Como compartilhar sem cadastro?",
    "Em Compartilhar, gere um link de leitura por 7 ou 30 dias. Qualquer pessoa com o link poderá consultar os lançamentos até a expiração ou revogação. Use Geral, Individual ou Lista de links para WhatsApp. Renovar ou revogar invalida todos os links anteriores.",
  ],
];
export function AccountMenu({
  exit,
  go,
  owner,
  create,
}: {
  exit: () => void;
  go?: (i: number) => void;
  owner?: boolean;
  create?: () => void;
}) {
  const { user } = useApp();
  const panel = useRef<HTMLDialogElement>(null);
  const faq = useRef<HTMLDialogElement>(null);
  return (
    <>
      <Button
        aria-label="Menu"
        aria-haspopup="dialog"
        onClick={() => panel.current?.showModal()}
      >
        <Menu aria-hidden="true" />
        {!go && "Menu"}
      </Button>
      <dialog
        onClick={(e) => {
          if (e.target !== e.currentTarget) return;
          const r = e.currentTarget.getBoundingClientRect();
          if (
            e.clientX < r.left ||
            e.clientX >= r.right ||
            e.clientY < r.top ||
            e.clientY >= r.bottom
          )
            e.currentTarget.close();
        }}
        className="account"
        ref={panel}
        aria-label="Menu da conta"
      >
        <div className="row">
          <h2>
            <CircleUserRound />
            Meu perfil
          </h2>
          <Button aria-label="Fechar" onClick={() => panel.current?.close()}>
            <X />
          </Button>
        </div>
        <div className="drawerLinks">
          {go && (
            <>
              <Button
                onClick={() => {
                  panel.current?.close();
                  create?.();
                }}
              >
                ＋ Novo evento
              </Button>
              <Button
                onClick={() => {
                  panel.current?.close();
                  go(7);
                }}
              >
                Relatório geral
              </Button>
              {[4, ...(owner ? [6, 5] : [])].map((i) => (
                <Button
                  key={i}
                  onClick={() => {
                    panel.current?.close();
                    go(i);
                  }}
                >
                  {sections[i]}
                </Button>
              ))}
            </>
          )}{" "}
          <Button
            aria-haspopup="dialog"
            onClick={() => {
              panel.current?.close();
              faq.current?.showModal();
              faq.current?.scrollTo(0, 0);
            }}
          >
            <BookOpen aria-hidden="true" />
            Ajuda
          </Button>
        </div>
        {user?.displayName && <b>{user.displayName}</b>}
        <p>
          {user?.email}
          <br />
          {user?.emailVerified ? "E-mail verificado" : "Verificação pendente"}
        </p>
        <section>
          <InstallApp />
          <Button
            onClick={() => {
              panel.current?.close();
              exit();
            }}
          >
            Sair
          </Button>
        </section>
        <small className="menuVersion">Versão {process.env.APP_VERSION}</small>
      </dialog>
      <HelpDialog faq={faq} />
    </>
  );
}

function HelpDialog({
  faq,
}: {
  faq: React.RefObject<HTMLDialogElement | null>;
}) {
  return (
    <dialog ref={faq} className="faqPage" aria-label="Ajuda">
      <div className="row">
        <h2>Ajuda</h2>
        <Button onClick={() => faq.current?.close()}>Voltar</Button>
      </div>
      <h2>
        <Info />
        Sobre o Viaja Junto
      </h2>
      <p>
        Divisão de despesas para viagens, festas e encontros. Os valores são
        distribuídos por cotas e os centavos são compensados no total.
      </p>
      <h2>Perguntas frequentes</h2>
      {help.map(([question, answer]) => (
        <details key={question}>
          <summary>{question}</summary>
          <p>{answer}</p>
        </details>
      ))}
    </dialog>
  );
}
