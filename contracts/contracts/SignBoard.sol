// SPDX-License-Identifier: MIT
pragma solidity ^0.8.24;

contract SignBoard {
    struct Document {
        address creator;
        string title;
        bytes32 docHash;
        address[] signers;
        uint256 signerCount;
        uint256 createdAt;
    }

    Document[] public documents;
    mapping(uint256 => mapping(address => bool)) public hasSigned;
    mapping(uint256 => mapping(address => bool)) public isRequired;
    mapping(address => uint256[]) private myDocs;

    function create(string calldata title, bytes32 docHash, address[] calldata requiredSigners) external returns (uint256) {
        uint256 id = documents.length;
        documents.push();
        Document storage d = documents[id];
        d.creator = msg.sender;
        d.title = title;
        d.docHash = docHash;
        d.signerCount = 0;
        d.createdAt = block.timestamp;
        myDocs[msg.sender].push(id);
        for (uint256 i = 0; i < requiredSigners.length; i++) {
            isRequired[id][requiredSigners[i]] = true;
            myDocs[requiredSigners[i]].push(id);
        }
        return id;
    }

    function sign(uint256 id) external {
        require(!hasSigned[id][msg.sender], "Already signed");
        hasSigned[id][msg.sender] = true;
        documents[id].signers.push(msg.sender);
        documents[id].signerCount++;
    }

    function getDocument(uint256 id) external view returns (Document memory) { return documents[id]; }
    function getMyDocs() external view returns (uint256[] memory) { return myDocs[msg.sender]; }
    function totalDocuments() external view returns (uint256) { return documents.length; }
}
