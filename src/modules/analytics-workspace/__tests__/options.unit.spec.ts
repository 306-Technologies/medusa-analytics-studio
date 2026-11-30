import {
  resolveWorkspaceHideCredit,
  resolveWorkspaceReadOnly,
} from "../service"

describe("resolveWorkspaceReadOnly", () => {
  it("is off when the option is left out", () => {
    expect(resolveWorkspaceReadOnly(undefined)).toBe(false)
    expect(resolveWorkspaceReadOnly(null)).toBe(false)
    expect(resolveWorkspaceReadOnly({})).toBe(false)
  })

  it("keeps a boolean", () => {
    expect(resolveWorkspaceReadOnly({ readOnly: true })).toBe(true)
    expect(resolveWorkspaceReadOnly({ readOnly: false })).toBe(false)
  })

  it("refuses anything else", () => {
    const options = JSON.parse('{"readOnly":"true"}')
    expect(() => resolveWorkspaceReadOnly(options)).toThrow(/readOnly/)
  })
})

describe("resolveWorkspaceHideCredit", () => {
  it("shows the credit when the option is left out", () => {
    expect(resolveWorkspaceHideCredit(undefined)).toBe(false)
    expect(resolveWorkspaceHideCredit({})).toBe(false)
  })

  it("keeps a boolean and refuses anything else", () => {
    expect(resolveWorkspaceHideCredit({ hideCredit: true })).toBe(true)
    const options = JSON.parse('{"hideCredit":"yes"}')
    expect(() => resolveWorkspaceHideCredit(options)).toThrow(/hideCredit/)
  })
})
