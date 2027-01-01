import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Alert, Button, Typography } from 'antd';
import { useSelector } from 'react-redux';
import { Selectors } from '../../store';
import { BankClient } from '../../store/clients';
import { BankConnection } from '../../types';
import { MessageCard } from '../MessageCard';
import { Links } from '../listViews';
import { loadPlaid, PlaidWindow } from './plaidWindow';
import { clearSignIn, readSignIn, SavedSignIn, saveSignIn } from './savedSignIn';

const client = new BankClient();

/** The bank returned to this page after the sign-in. On a computer it uses a popup instead. */
const isReturning = () => new URLSearchParams(window.location.search).has('oauth_state_id');
const getConnectionId = () => new URLSearchParams(window.location.search).get('connection') ?? undefined;

/**
 * The page for Plaid's window. It's opened and left with a full page load, because only this page may load scripts
 * from Plaid, see server/app.ts.
 */
export const SignIn = () => {
  const workbookId = useSelector(Selectors.activeWorkbook)?.id;
  const [connections, setConnections] = useState<BankConnection[]>();
  const [progress, setProgress] = useState('');
  const [error, setError] = useState('');
  /** A finished sign-in that couldn't be saved. */
  const [unsaved, setUnsaved] = useState<SavedSignIn>();
  const [connectionId, setConnectionId] = useState(getConnectionId);
  const plaidWindow = useRef<PlaidWindow>(undefined);
  const started = useRef(false);

  /** Runs one step, and shows its error. */
  const run = useCallback(async (text: string, step: () => Promise<void>) => {
    setError('');
    setProgress(text);
    try {
      await step();
    } catch (error) {
      setError((error as Error).message);
      setProgress('');
    }
  }, []);

  const save = useCallback(
    (signIn: SavedSignIn) =>
      run('Saving the connection…', async () => {
        const { connectionId, result, workbookId } = signIn;
        setUnsaved(signIn);
        let id = connectionId;
        if (id) {
          await client.loadAccounts(workbookId, id);
        } else {
          const { connections } = await client.connect(workbookId, result!);
          // the new one has no accounts chosen. A bank that is connected twice is unusual, but possible
          const added = connections.filter(
            ({ accounts, institution_id }) =>
              institution_id === result!.institution_id && !accounts.some((account) => account.account_id)
          );
          id = added[0]?.id;
        }
        clearSignIn();
        window.location.replace(id ? Links.connection(id) : Links.connections());
      }),
    [run]
  );

  const open = useCallback(
    async (signIn: SavedSignIn, returnedTo?: string) => {
      const plaid = await loadPlaid(signIn.link.script);
      plaidWindow.current?.destroy();
      plaidWindow.current = plaid.create({
        token: signIn.link.token,
        receivedRedirectUri: returnedTo,
        onSuccess: (public_token, { institution }) => {
          const { institution_id = 'unknown', name: institution_name = 'Bank' } = institution ?? {};
          const finished = { ...signIn, result: { public_token, institution_id, institution_name } };
          // it goes on when this page is opened again, if it's closed before the server has saved it
          saveSignIn(finished);
          save(finished);
        },
        onExit: (error) => {
          clearSignIn();
          setProgress('');
          setError(error ? error.display_message || `Plaid stopped with ${error.error_code}` : '');
        },
      });
      plaidWindow.current.open();
      setProgress("Continue in Plaid's window.");
    },
    [save]
  );

  useEffect(() => {
    // in development, React runs every effect twice
    if (!workbookId || started.current) {
      return;
    }
    started.current = true;
    const signIn = readSignIn();
    if (signIn?.result) {
      setConnectionId(signIn.connectionId);
      save(signIn);
    } else if (isReturning()) {
      setConnectionId(signIn?.connectionId);
      run("Opening Plaid's window…", async () => {
        if (!signIn) {
          throw new Error('The sign-in started in another browser, or too long ago. Please start again');
        }
        await open(signIn, window.location.href);
      });
    }
    client
      .getInfo(workbookId)
      .then((info) => setConnections(info.connections))
      .catch((error) => setError(error.message));
  }, [open, run, save, workbookId]);

  const handleStart = () =>
    run("Opening Plaid's window…", async () => {
      const link = await client.createLink(workbookId!, connectionId);
      const signIn = { workbookId: workbookId!, connectionId, link };
      saveSignIn(signIn);
      await open(signIn);
    });

  const connected = connections?.find(({ id }) => id === connectionId);
  const names = connections?.map((connection) => connection.institution_name) ?? [];

  const explanation = connectionId ? (
    <Typography.Text type="secondary">
      Sign in again in Plaid&apos;s window, or choose other accounts there. It stays the same connection.
    </Typography.Text>
  ) : (
    <>
      <Typography.Text type="secondary">
        Choose your bank in Plaid&apos;s window and sign in. Many large banks use their own page for that. At others, you
        type the password into Plaid&apos;s window, and Plaid keeps it.
      </Typography.Text>
      <Typography.Text type="secondary">
        Plaid allows only a few connections, and disconnecting a bank doesn&apos;t give one back.
      </Typography.Text>
      {names.length > 0 && (
        <Alert
          title={`Already connected: ${names.join(', ')}. To add an account there, go back and press "Change accounts".`}
          type="info"
        />
      )}
    </>
  );

  return (
    <MessageCard title={connectionId ? `Sign in at ${connected?.institution_name ?? 'the bank'}` : 'Connect a bank'}>
      {error && <Alert title={error} type="error" />}
      {progress ? <Typography.Text type="secondary">{progress}</Typography.Text> : !unsaved && explanation}
      {unsaved && !progress && (
        <>
          <Typography.Text type="secondary">
            You are signed in at the bank, but this isn&apos;t saved yet. Trying again doesn&apos;t need a new sign-in.
          </Typography.Text>
          <Button onClick={() => save(unsaved)} type="primary">
            Try again
          </Button>
        </>
      )}
      {!unsaved && !progress && (
        <Button disabled={!connections} onClick={handleStart} size="large" type="primary">
          Continue
        </Button>
      )}
      {/* a full page load, so that the usual security rules are back */}
      <Button href={Links.connections()} type="link">
        Back to Connections
      </Button>
    </MessageCard>
  );
};
