/**
 * Endpoint bindings for the IPA Bridge panel.
 *
 * All IPA endpoints are public, read-only conversions — they run as queries
 * (GET maps) or on-demand mutations (POST conversions), matching the API
 * contract in `zolai-core/zolai/api/ipa_router.py`.
 */

import { useQuery, useMutation } from '@tanstack/react-query'
import { apiGet, apiPost } from '../../lib/api'
import { endpointPath } from '../../lib/endpoints'

export interface IPAToZolaiRequest {
  ipa: string
  apply_tones?: boolean
}

export interface IPAToZolaiResponse {
  zolai: string
  input: string
  unmapped: string[]
}

export interface ZolaiToIPARequest {
  text: string
  include_tones?: boolean
}

export interface ZolaiToIPAResponse {
  ipa: string
  input: string
  unmapped: string[]
}

export interface RoundTripRequest {
  ipa: string
}

export interface RoundTripResponse {
  ipa: string
  zolai: string
  round_tripped_ipa: string
  is_stable: boolean
}

export interface IPAMap {
  [key: string]: string
}

export interface IPAHealth {
  status: string
  service: string
  version: string
}

/** GET /ipa/health — service health check. */
export function useIPAHealth() {
  return useQuery({
    queryKey: ['ipa', 'health'],
    queryFn: async (): Promise<IPAHealth> =>
      apiGet<IPAHealth>(endpointPath('ipa.health')),
  })
}

/** GET /ipa/maps/consonants — IPA → Zolai consonant mapping table. */
export function useConsonantMap() {
  return useQuery({
    queryKey: ['ipa', 'maps', 'consonants'],
    queryFn: async (): Promise<IPAMap> =>
      apiGet<IPAMap>(endpointPath('ipa.maps.consonants')),
  })
}

/** GET /ipa/maps/vowels — IPA → Zolai vowel mapping table. */
export function useVowelMap() {
  return useQuery({
    queryKey: ['ipa', 'maps', 'vowels'],
    queryFn: async (): Promise<IPAMap> =>
      apiGet<IPAMap>(endpointPath('ipa.maps.vowels')),
  })
}

/** GET /ipa/maps/tones — IPA tone → Zolai tone-number mapping table. */
export function useToneMap() {
  return useQuery({
    queryKey: ['ipa', 'maps', 'tones'],
    queryFn: async (): Promise<IPAMap> =>
      apiGet<IPAMap>(endpointPath('ipa.maps.tones')),
  })
}

/** POST /ipa/to-zolai — IPA transcription → Zolai/Tedim orthography. */
export function useIPAToZolai() {
  return useMutation({
    mutationFn: async (req: IPAToZolaiRequest): Promise<IPAToZolaiResponse> =>
      apiPost<IPAToZolaiResponse>(endpointPath('ipa.to-zolai'), req),
  })
}

/** POST /ipa/to-ipa — Zolai/Tedim orthography → IPA transcription. */
export function useZolaiToIPA() {
  return useMutation({
    mutationFn: async (req: ZolaiToIPARequest): Promise<ZolaiToIPAResponse> =>
      apiPost<ZolaiToIPAResponse>(endpointPath('ipa.to-ipa'), req),
  })
}

/** POST /ipa/round-trip — IPA → Zolai → IPA round-trip stability check. */
export function useIPARoundTrip() {
  return useMutation({
    mutationFn: async (req: RoundTripRequest): Promise<RoundTripResponse> =>
      apiPost<RoundTripResponse>(endpointPath('ipa.round-trip'), req),
  })
}
