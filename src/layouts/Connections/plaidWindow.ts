/** What we use of Plaid's script, see https://plaid.com/docs/link/web/ */
interface PlaidScript {
  create(options: {
    token: string;
    /** The address with which the bank returned to this page. */
    receivedRedirectUri?: string;
    onSuccess: (publicToken: string, metadata: { institution: { institution_id: string; name: string } | null }) => void;
    onExit: (error: { display_message: string | null; error_code: string } | null) => void;
  }): PlaidWindow;
}

export interface PlaidWindow {
  open(): void;
  destroy(): void;
}

const getPlaid = () => (window as { Plaid?: PlaidScript }).Plaid;

export const loadPlaid = (address: string) =>
  new Promise<PlaidScript>((resolve, reject) => {
    const fail = () => reject(new Error("Plaid's window can't be loaded. Is an ad blocker stopping it?"));
    const handleLoad = () => {
      const plaid = getPlaid();
      if (plaid) {
        resolve(plaid);
      } else {
        fail();
      }
    };
    if (getPlaid()) {
      handleLoad();
      return;
    }
    const script = document.createElement('script');
    script.src = address;
    script.onload = handleLoad;
    script.onerror = () => {
      // the next try needs a new one
      script.remove();
      fail();
    };
    document.head.append(script);
  });
