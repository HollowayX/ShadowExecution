import { useMemo, useState } from 'react';
import { useAccount, useReadContract } from 'wagmi';
import { ethers } from 'ethers';
import { QuestionCard } from './QuestionCard';
import type { QuizQuestion } from './QuestionCard';
import { useEthersSigner } from '../hooks/useEthersSigner';
import { useZamaInstance } from '../hooks/useZamaInstance';
import { CONTRACT_ABI, CONTRACT_ADDRESS } from '../config/contracts';
import '../styles/quiz.css';

type DecryptedProgress = {
  score: bigint;
  solved: boolean;
  answers: number[];
};

const QUESTIONS: QuizQuestion[] = [
  {
    id: 1,
    title: 'Encrypted logic',
    prompt: 'Which option best describes FHE processing on-chain?',
    options: [
      { label: 'Data must be decrypted before running logic', value: 1 },
      { label: 'Only hashes are processed', value: 2 },
      { label: 'Encrypted values are handled directly', value: 3, note: 'Ciphertexts stay encrypted' },
      { label: 'It behaves like a zero-knowledge proof', value: 4 },
    ],
  },
  {
    id: 2,
    title: 'Access control',
    prompt: 'How do players gain permission to read encrypted outputs?',
    options: [
      { label: 'Permissions are global by default', value: 1 },
      { label: 'The contract grants ACL on each update', value: 2, note: 'FHE.allow shares access' },
      { label: 'Only miners can read ciphertexts', value: 3 },
      { label: 'Decryption happens automatically', value: 4 },
    ],
  },
  {
    id: 3,
    title: 'Game rewards',
    prompt: 'When are points released to a player?',
    options: [
      { label: 'After matching the hidden answer key', value: 1, note: '100 encrypted points' },
      { label: 'At deployment time', value: 2 },
      { label: 'On every transaction', value: 3 },
      { label: 'Never, they are only simulated', value: 4 },
    ],
  },
  {
    id: 4,
    title: 'Network target',
    prompt: 'Which network hosts this experience?',
    options: [
      { label: 'Sepolia FHE testnet', value: 1 },
      { label: 'Ethereum mainnet', value: 2 },
      { label: 'Localhost only', value: 3 },
      { label: 'A private fork', value: 4 },
    ],
  },
];

const normalizeHandle = (value: unknown): string | null => {
  if (!value) return null;
  if (typeof value === 'string') return value;
  if (typeof value === 'bigint') return ethers.toBeHex(value, 32);
  if (typeof value === 'number') return ethers.toBeHex(value, 32);
  return null;
};

export function QuizApp() {
  const { address, isConnected } = useAccount();
  const signer = useEthersSigner();
  const { instance, isLoading: relayerLoading, error: relayerError } = useZamaInstance();

  const [selections, setSelections] = useState<Record<number, number>>({});
  const [isJoining, setIsJoining] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [decrypting, setDecrypting] = useState(false);
  const [decrypted, setDecrypted] = useState<DecryptedProgress | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  const { data: statusData, refetch: refetchStatus } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getPlayerStatus',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: encryptedScore, refetch: refetchScore } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getEncryptedScore',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: solvedFlag, refetch: refetchSolved } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getSolvedFlag',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const { data: lastAnswers, refetch: refetchAnswers } = useReadContract({
    address: CONTRACT_ADDRESS,
    abi: CONTRACT_ABI,
    functionName: 'getLastAnswers',
    args: address ? [address] : undefined,
    query: { enabled: !!address },
  });

  const joined = Boolean(statusData?.[0]);
  const lastInteraction = statusData?.[1] ? Number(statusData[1]) : null;

  const selectedValues = useMemo<(number | null)[]>(() => QUESTIONS.map((q) => selections[q.id] ?? null), [selections]);

  const allAnswered = selectedValues.every((value) => typeof value === 'number' && value > 0);

  const resetDecryptedState = () => setDecrypted(null);

  const refreshReads = async () => {
    await Promise.all([refetchStatus(), refetchScore(), refetchSolved(), refetchAnswers()]);
  };

  const handleJoin = async () => {
    if (!isConnected || !address) {
      setStatusMessage('Connect your wallet to join.');
      return;
    }

    const resolvedSigner = await signer;
    if (!resolvedSigner) {
      setStatusMessage('Signer unavailable. Connect your wallet again.');
      return;
    }

    try {
      setIsJoining(true);
      setStatusMessage(null);
      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, resolvedSigner);
      const tx = await contract.joinGame();
      await tx.wait();
      await refreshReads();
      resetDecryptedState();
      setStatusMessage('Joined the encrypted arena. You are clear to submit answers.');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Failed to join the game.');
    } finally {
      setIsJoining(false);
    }
  };

  const handleSubmit = async () => {
    if (!joined) {
      setStatusMessage('Join the game first.');
      return;
    }
    if (!allAnswered) {
      setStatusMessage('Pick an option for every question.');
      return;
    }
    if (!instance || relayerLoading) {
      setStatusMessage('Encryption service is still warming up.');
      return;
    }
    const resolvedSigner = await signer;
    if (!resolvedSigner || !address) {
      setStatusMessage('Connect your wallet to submit answers.');
      return;
    }

    try {
      setIsSubmitting(true);
      setStatusMessage(null);
      const orderedAnswers = QUESTIONS.map((question) => selections[question.id]);

      const buffer = instance.createEncryptedInput(CONTRACT_ADDRESS, address);
      orderedAnswers.forEach((answer) => buffer.add8(answer));
      const encrypted = await buffer.encrypt();

      const contract = new ethers.Contract(CONTRACT_ADDRESS, CONTRACT_ABI, resolvedSigner);
      const tx = await contract.submitAnswers(
        encrypted.handles[0],
        encrypted.handles[1],
        encrypted.handles[2],
        encrypted.handles[3],
        encrypted.inputProof,
      );
      await tx.wait();
      await refreshReads();
      resetDecryptedState();
      setStatusMessage('Submission received. Decrypt your progress to see how you did.');
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Failed to submit answers.');
    } finally {
      setIsSubmitting(false);
    }
  };

  const decryptProgress = async () => {
    if (!instance) {
      setStatusMessage('Relayer is not ready yet.');
      return;
    }
    const resolvedSigner = await signer;
    if (!resolvedSigner || !address) {
      setStatusMessage('Connect your wallet to decrypt.');
      return;
    }

    const scoreHandle = normalizeHandle(encryptedScore);
    const solvedHandle = normalizeHandle(solvedFlag);
    const answersHandles =
      (lastAnswers as readonly unknown[] | undefined)?.map(normalizeHandle).filter((handle): handle is string => Boolean(handle)) ?? [];

    if (!scoreHandle || !solvedHandle || answersHandles.length !== QUESTIONS.length) {
      setStatusMessage('No encrypted data to decrypt yet. Join and submit answers first.');
      return;
    }

    try {
      setDecrypting(true);
      const keypair = instance.generateKeypair();
      const contractAddresses = [CONTRACT_ADDRESS];
      const startTimeStamp = Math.floor(Date.now() / 1000).toString();
      const durationDays = '10';
      const handleContractPairs = [
        { handle: scoreHandle, contractAddress: CONTRACT_ADDRESS },
        { handle: solvedHandle, contractAddress: CONTRACT_ADDRESS },
        ...answersHandles.map((handle) => ({ handle, contractAddress: CONTRACT_ADDRESS })),
      ];

      const eip712 = instance.createEIP712(keypair.publicKey, contractAddresses, startTimeStamp, durationDays);
      const signature = await resolvedSigner.signTypedData(
        eip712.domain,
        { UserDecryptRequestVerification: eip712.types.UserDecryptRequestVerification },
        eip712.message,
      );

      const result = await instance.userDecrypt(
        handleContractPairs,
        keypair.privateKey,
        keypair.publicKey,
        signature.replace('0x', ''),
        contractAddresses,
        address,
        startTimeStamp,
        durationDays,
      );

      setDecrypted({
        score: BigInt(result[scoreHandle] ?? 0),
        solved: Boolean(result[solvedHandle]),
        answers: answersHandles.map((handle) => Number(result[handle] ?? 0)),
      });
    } catch (error) {
      setStatusMessage(error instanceof Error ? error.message : 'Failed to decrypt your progress.');
    } finally {
      setDecrypting(false);
    }
  };

  return (
    <div className="quiz-shell">
      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Game status</p>
            <h2>Encrypted progression</h2>
          </div>
          <div className="status-chips">
            <span className={`chip ${joined ? 'chip-success' : ''}`}>{joined ? 'Joined' : 'Not joined'}</span>
            <span className={`chip ${relayerLoading ? 'chip-warn' : 'chip-success'}`}>
              {relayerLoading ? 'Loading relayer' : 'Relayer ready'}
            </span>
          </div>
        </div>

        <div className="status-grid">
          <div className="status-card">
            <p className="status-label">Encrypted score</p>
            <p className="status-value">{encryptedScore ? normalizeHandle(encryptedScore) : '—'}</p>
          </div>
          <div className="status-card">
            <p className="status-label">Completion flag</p>
            <p className="status-value">{solvedFlag ? normalizeHandle(solvedFlag) : '—'}</p>
          </div>
          <div className="status-card">
            <p className="status-label">Last submission</p>
            <p className="status-value">
              {lastInteraction ? new Date(lastInteraction * 1000).toLocaleString() : 'No attempts yet'}
            </p>
          </div>
        </div>

        <div className="actions-row">
          <button className="primary-btn" onClick={handleJoin} disabled={!isConnected || isJoining}>
            {isJoining ? 'Joining…' : joined ? 'Joined' : 'Join game'}
          </button>
          <button className="ghost-btn" onClick={decryptProgress} disabled={decrypting || relayerLoading}>
            {decrypting ? 'Decrypting…' : 'Decrypt my progress'}
          </button>
        </div>

        {statusMessage ? <div className="status-note">{statusMessage}</div> : null}
        {relayerError ? <div className="status-note warn">{relayerError}</div> : null}

        {decrypted ? (
          <div className="decrypted-card">
            <div>
              <p className="eyebrow">Decrypted result</p>
              <h3>{decrypted.solved ? 'Secret code matched' : 'Keep trying'}</h3>
              <p className="status-label">Points</p>
              <p className="score-value">{decrypted.score.toString()} pts</p>
            </div>
            <div>
              <p className="status-label">Your last answers</p>
              <div className="answer-pill-row">
                {decrypted.answers.map((answer, idx) => (
                  <span key={idx} className="pill strong">
                    Q{idx + 1}: {answer}
                  </span>
                ))}
              </div>
            </div>
          </div>
        ) : null}
      </section>

      <section className="panel">
        <div className="panel-head">
          <div>
            <p className="eyebrow">Quiz flow</p>
            <h2>Answer all four questions</h2>
          </div>
          <div className="small-print">
            <p>Encrypted writes use ethers; reads rely on viem through wagmi hooks.</p>
          </div>
        </div>

        <div className="questions-grid">
          {QUESTIONS.map((question, index) => (
            <QuestionCard
              key={question.id}
              question={question}
              selectedValue={selectedValues[index]}
              onSelect={(value) => {
                setSelections((prev: Record<number, number>) => ({ ...prev, [question.id]: value }));
                resetDecryptedState();
              }}
            />
          ))}
        </div>

        <div className="actions-row">
          <button className="primary-btn" onClick={handleSubmit} disabled={!joined || isSubmitting || !allAnswered}>
            {isSubmitting ? 'Submitting…' : 'Encrypt & submit answers'}
          </button>
          {!allAnswered ? <span className="status-note warn">Select an option for each prompt.</span> : null}
        </div>
      </section>
    </div>
  );
}
