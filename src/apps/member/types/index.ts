export interface MemberProfile {
  id: string
  username: string
  phone: string
  nickname: string
  status: string
  version: number
}

export interface MemberLoginResponse {
  tokenType: string
  accessToken: string
  expiresIn: number
  user: MemberProfile
}

export interface MemberAddress {
  id: string
  memberId: string
  receiverName: string
  receiverPhone: string
  province: string
  city: string
  district: string
  detail: string
  isDefault: boolean
  version: number
}

export interface AddressPayload {
  receiverName: string
  receiverPhone: string
  province: string
  city: string
  district: string
  detail: string
  isDefault: boolean
}

export interface AddressUpdatePayload extends AddressPayload {
  version: number
}
