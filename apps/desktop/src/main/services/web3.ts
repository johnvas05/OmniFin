import { isAddress } from 'viem'

export interface Web3Service {
  isValidEVMAddress(address: string): boolean
  resolveChain(chainName: string): number | null
}

export class Viem3Service implements Web3Service {
  private readonly chainIds: Record<string, number> = {
    ethereum: 1,
    polygon:  137,
    arbitrum: 42161,
    optimism: 10,
    base:     8453,
  }

  isValidEVMAddress(address: string): boolean {
    return isAddress(address)
  }

  resolveChain(chainName: string): number | null {
    return this.chainIds[chainName.toLowerCase()] ?? null
  }
}
