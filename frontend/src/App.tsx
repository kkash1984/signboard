import { useState, useEffect } from "react";
import { useAccount, useReadContract, useWriteContract, useWaitForTransactionReceipt } from "wagmi";
import { ConnectButton } from "@rainbow-me/rainbowkit";
import { formatDistanceToNow, shortAddr } from "./utils";
import { keccak256, toBytes } from "viem";

const ADDR = import.meta.env.VITE_CONTRACT_ADDRESS as `0x${string}`;
const ABI = [
  { name: "create", type: "function", stateMutability: "nonpayable", inputs: [{ name: "title", type: "string" }, { name: "docHash", type: "bytes32" }, { name: "requiredSigners", type: "address[]" }], outputs: [{ name: "", type: "uint256" }] },
  { name: "sign", type: "function", stateMutability: "nonpayable", inputs: [{ name: "id", type: "uint256" }], outputs: [] },
  { name: "getDocument", type: "function", stateMutability: "view", inputs: [{ name: "id", type: "uint256" }], outputs: [{ name: "", type: "tuple", components: [{ name: "creator", type: "address" }, { name: "title", type: "string" }, { name: "docHash", type: "bytes32" }, { name: "signers", type: "address[]" }, { name: "signerCount", type: "uint256" }, { name: "createdAt", type: "uint256" }] }] },
  { name: "getMyDocs", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256[]" }] },
  { name: "hasSigned", type: "function", stateMutability: "view", inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], outputs: [{ name: "", type: "bool" }] },
  { name: "isRequired", type: "function", stateMutability: "view", inputs: [{ name: "", type: "uint256" }, { name: "", type: "address" }], outputs: [{ name: "", type: "bool" }] },
  { name: "totalDocuments", type: "function", stateMutability: "view", inputs: [], outputs: [{ name: "", type: "uint256" }] },
] as const;

const ACCENT = "#4ade80";

function DocCard({ id, address, onRefetch }: { id: bigint; address?: string; onRefetch: () => void }) {
  const { data: doc, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "getDocument", args: [id] });
  const { data: signed } = useReadContract({ address: ADDR, abi: ABI, functionName: "hasSigned", args: id !== undefined && address ? [id, address as `0x${string}`] : undefined, query: { enabled: !!address } });
  const { data: required } = useReadContract({ address: ADDR, abi: ABI, functionName: "isRequired", args: id !== undefined && address ? [id, address as `0x${string}`] : undefined, query: { enabled: !!address } });
  const { writeContract, isPending } = useWriteContract();
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  useEffect(() => { if (isSuccess) { refetch(); onRefetch(); } }, [isSuccess]);
  if (!doc) return null;
  const d = doc as any;
  const isCreator = address && d.creator.toLowerCase() === address.toLowerCase();
  const needsMySign = required && !signed;

  return (
    <div style={{ background: "#1e293b", borderRadius: 10, padding: "14px 16px", marginBottom: 10, borderLeft: `3px solid ${needsMySign ? "#fbbf24" : signed ? ACCENT : "#334155"}` }}>
      <div style={{ display: "flex", justifyContent: "space-between", marginBottom: 6 }}>
        <span style={{ color: "#e2e8f0", fontWeight: 600, fontSize: 14 }}>{d.title}</span>
        <span style={{ fontSize: 11, color: ACCENT }}>✓ {d.signerCount.toString()} signed</span>
      </div>
      <div style={{ fontSize: 11, color: "#475569", marginBottom: 6 }}>
        By {shortAddr(d.creator)} {isCreator ? "(you)" : ""} • {formatDistanceToNow(Number(d.createdAt))}
      </div>
      <div style={{ fontSize: 10, color: "#334155", fontFamily: "monospace", marginBottom: 8, wordBreak: "break-all" }}>
        {d.docHash}
      </div>
      {d.signers.length > 0 && (
        <div style={{ fontSize: 11, color: "#64748b", marginBottom: 8 }}>
          Signers: {d.signers.slice(0, 3).map((s: string) => shortAddr(s)).join(", ")}{d.signers.length > 3 ? ` +${d.signers.length - 3}` : ""}
        </div>
      )}
      <div style={{ display: "flex", gap: 8 }}>
        {needsMySign && address && (
          <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "sign", args: [id] }, { onSuccess: h => setTxHash(h) })} disabled={isPending} style={{ padding: "5px 14px", background: ACCENT, color: "#000", border: "none", borderRadius: 6, cursor: "pointer", fontSize: 12, fontWeight: 700 }}>
            ✍️ Sign
          </button>
        )}
        {signed && <span style={{ fontSize: 12, color: ACCENT, fontWeight: 700 }}>✅ You signed</span>}
      </div>
    </div>
  );
}

export default function App() {
  const { address } = useAccount();
  const [tab, setTab] = useState<"docs" | "create">("docs");
  const [title, setTitle] = useState("");
  const [content, setContent] = useState("");
  const [signers, setSigners] = useState("");
  const [txHash, setTxHash] = useState<`0x${string}` | undefined>();

  const { writeContract, isPending } = useWriteContract();
  const { isSuccess } = useWaitForTransactionReceipt({ hash: txHash });
  const { data: total, refetch } = useReadContract({ address: ADDR, abi: ABI, functionName: "totalDocuments" });
  const { data: myIds, refetch: refetchMy } = useReadContract({ address: ADDR, abi: ABI, functionName: "getMyDocs", query: { enabled: !!address } });

  useEffect(() => { if (isSuccess) { refetch(); refetchMy(); setTitle(""); setContent(""); setSigners(""); setTxHash(undefined); setTab("docs"); } }, [isSuccess]);

  const ids = (myIds as bigint[]) ?? [];
  const signerList = signers.split("\n").map(s => s.trim()).filter(s => s.startsWith("0x")) as `0x${string}`[];
  const docHash = content ? keccak256(toBytes(content)) as `0x${string}` : "0x0000000000000000000000000000000000000000000000000000000000000000" as `0x${string}`;

  return (
    <div style={{ minHeight: "100vh", background: "#080b14" }}>
      <div style={{ maxWidth: 600, margin: "0 auto", padding: 16 }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, color: ACCENT }}>📝 SignBoard</div>
            <div style={{ fontSize: 12, color: "#64748b" }}>{total?.toString() ?? "0"} documents created</div>
          </div>
          <ConnectButton />
        </div>

        <div style={{ display: "flex", gap: 8, marginBottom: 20 }}>
          {(["docs", "create"] as const).map(t => (
            <button key={t} onClick={() => setTab(t)} style={{ flex: 1, padding: 8, borderRadius: 8, border: "none", cursor: "pointer", background: tab === t ? ACCENT : "#1e293b", color: tab === t ? "#000" : "#fff", fontWeight: 600, fontSize: 13 }}>
              {t === "docs" ? "My Documents" : "Create Document"}
            </button>
          ))}
        </div>

        {tab === "docs" && (
          !address ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>Connect wallet first</div> :
            ids.length === 0 ? <div style={{ textAlign: "center", color: "#64748b", padding: 40 }}>No documents. Create one to get started.</div> :
              ids.map(id => <DocCard key={id.toString()} id={id} address={address} onRefetch={refetchMy} />)
        )}

        {tab === "create" && (
          <div style={{ background: "#1e293b", borderRadius: 12, padding: 20 }}>
            {!address ? <div style={{ textAlign: "center", color: "#64748b", padding: 24 }}>Connect wallet first</div> : (
              <>
                <input value={title} onChange={e => setTitle(e.target.value)} placeholder="Document title..." style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, boxSizing: "border-box", marginBottom: 10 }} />
                <textarea value={content} onChange={e => setContent(e.target.value)} placeholder="Document content (hashed on-chain)..." rows={4} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 13, resize: "vertical", boxSizing: "border-box", marginBottom: 10 }} />
                {content && <div style={{ fontSize: 10, color: "#475569", fontFamily: "monospace", marginBottom: 10, wordBreak: "break-all" }}>Hash: {docHash}</div>}
                <div style={{ marginBottom: 14 }}>
                  <div style={{ color: "#94a3b8", fontSize: 12, marginBottom: 4 }}>Required signers (one address per line)</div>
                  <textarea value={signers} onChange={e => setSigners(e.target.value)} placeholder={"0xAlice...\n0xBob..."} rows={3} style={{ width: "100%", background: "#0f172a", border: "1px solid #334155", borderRadius: 8, padding: "10px 12px", color: "#e2e8f0", fontSize: 12, resize: "vertical", boxSizing: "border-box" }} />
                  {signerList.length > 0 && <div style={{ fontSize: 11, color: ACCENT, marginTop: 4 }}>{signerList.length} signers required</div>}
                </div>
                <button onClick={() => writeContract({ address: ADDR, abi: ABI, functionName: "create", args: [title, docHash as `0x${string}`, signerList] }, { onSuccess: h => setTxHash(h) })} disabled={!title || !content || isPending} style={{ width: "100%", padding: 12, background: title && content ? ACCENT : "#334155", color: "#000", border: "none", borderRadius: 8, cursor: title && content ? "pointer" : "not-allowed", fontWeight: 700, fontSize: 15 }}>
                  {isPending ? "Creating..." : isSuccess ? "✅ Document Created!" : "📝 Create Document"}
                </button>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
